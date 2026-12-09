import JSZip from 'jszip';

import { GenerationError } from './anthropic';
import type { ExtractResponse } from './schemas';

export type SourceKind = 'pdf' | 'pptx';
export type ReadPdfPages = (bytes: Uint8Array) => Promise<string[]>;

/** Sous ce nombre moyen de caractères par page, le PDF est une suite d'images (scan). */
const MIN_CHARS_PER_PAGE = 25;
/** Garde-fous contre une archive piégée (des Go une fois décompressée). */
const MAX_SLIDES = 1_000;
const MAX_EXTRACTED_CHARS = 2_000_000;
/** Une diapositive réelle pèse quelques dizaines de Ko de XML ; au-delà, l'archive est refusée. */
const MAX_XML_ENTRY_CHARS = 4_000_000;
/** Budget total de XML décompressé pour un fichier. */
const MAX_XML_TOTAL_CHARS = 40_000_000;
const MAX_CODE_POINT = 0x10ffff;

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // PK..

function startsWith(bytes: Uint8Array, magic: readonly number[]): boolean {
  return magic.every((value, index) => bytes[index] === value);
}

/** Type réel du fichier, d'après ses premiers octets (le nom et le type MIME ne suffisent pas). */
export function detectKind(bytes: Uint8Array, fileName: string): SourceKind {
  if (startsWith(bytes, PDF_MAGIC)) return 'pdf';
  if (startsWith(bytes, ZIP_MAGIC) && fileName.toLowerCase().endsWith('.pptx')) return 'pptx';
  throw new GenerationError('Fichier non pris en charge : choisis un PDF ou un PowerPoint (.pptx).', 415);
}

function countVisibleChars(text: string): number {
  return text.replace(/\s/g, '').length;
}

/** Lignes nettoyées, pages séparées par une ligne vide. */
function joinPages(pages: readonly string[]): string {
  return pages
    .map((page) =>
      page
        .split('\n')
        .map((line) => line.replace(/[ \t]+/g, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
    )
    .filter((page) => page.length > 0)
    .join('\n\n');
}

export async function extractPdf(bytes: Uint8Array, readPages: ReadPdfPages): Promise<ExtractResponse> {
  let pages: string[];
  try {
    pages = await readPages(bytes);
  } catch (error) {
    if (error instanceof GenerationError) throw error;
    const name = error instanceof Error ? error.name : '';
    if (name === 'PasswordException') {
      throw new GenerationError('Ce PDF est protégé par un mot de passe : enlève la protection puis réessaie.', 422);
    }
    throw new GenerationError('Ce PDF est illisible ou abîmé.', 422);
  }
  const text = joinPages(pages);
  const pageCount = Math.max(pages.length, 1);
  const visible = countVisibleChars(text);
  if (visible / pageCount < MIN_CHARS_PER_PAGE) {
    throw new GenerationError(
      'Ce PDF semble scanné : il ne contient pas de texte sélectionnable. Carl ne lit pas encore les images ; exporte-le en PDF texte ou colle le texte.',
      422,
    );
  }
  return { text: text.slice(0, MAX_EXTRACTED_CHARS), sourceType: 'pdf', pageCount };
}

const XML_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Caractère d'une entité numérique, ou l'entité telle quelle si elle ne désigne aucun caractère valide. */
function fromCodePoint(code: number, match: string): string {
  const isSurrogate = code >= 0xd800 && code <= 0xdfff;
  return Number.isInteger(code) && code >= 0 && code <= MAX_CODE_POINT && !isSurrogate ? String.fromCodePoint(code) : match;
}

function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,8}|#\d{1,8}|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) return fromCodePoint(parseInt(entity.slice(2), 16), match);
    if (entity.startsWith('#')) return fromCodePoint(parseInt(entity.slice(1), 10), match);
    return XML_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/**
 * Contenu de chaque `<open>…</close>`, en un seul passage (pas d'expression régulière paresseuse,
 * qui deviendrait quadratique sur un XML piégé plein de balises jamais fermées).
 */
function innerBlocks(xml: string, opening: RegExp, closing: string): string[] {
  return xml
    .split(closing)
    .slice(0, -1)
    .flatMap((segment) => {
      let start = -1;
      for (const match of segment.matchAll(opening)) start = match.index + match[0].length;
      return start < 0 ? [] : [segment.slice(start)];
    });
}

/** Paragraphes d'une diapositive ou de ses notes : les `<a:t>` de chaque `<a:p>`. */
export function slideParagraphs(xml: string): string[] {
  return innerBlocks(xml, /<a:p[\s>]/g, '</a:p>')
    .map((paragraph) => decodeXml(innerBlocks(paragraph, /<a:t>/g, '</a:t>').join('')).replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
}

/** Flux interne de JSZip (présent à l'exécution, absent de ses types publics). */
interface EntryStream {
  on(event: 'data', listener: (chunk: string) => void): EntryStream;
  on(event: 'error', listener: (error: Error) => void): EntryStream;
  on(event: 'end', listener: () => void): EntryStream;
  pause(): EntryStream;
  resume(): EntryStream;
}

/**
 * Lit une entrée de l'archive par morceaux et s'arrête dès qu'elle dépasse la limite :
 * une bombe de décompression n'est jamais dépliée en entier, même si sa taille annoncée ment.
 */
function readEntry(file: JSZip.JSZipObject, maxChars: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const parts: string[] = [];
    let size = 0;
    let stopped = false;
    const stream = (file as unknown as { internalStream: (type: 'string') => EntryStream }).internalStream('string');
    stream
      .on('data', (chunk: string) => {
        if (stopped) return;
        size += chunk.length;
        if (size > maxChars) {
          stopped = true;
          stream.pause();
          reject(new GenerationError('Ce PowerPoint contient une diapositive anormalement lourde : il est refusé.', 413));
          return;
        }
        parts.push(chunk);
      })
      .on('error', (error: Error) => {
        if (!stopped) reject(error);
      })
      .on('end', () => {
        if (!stopped) resolve(parts.join(''));
      });
    stream.resume();
  });
}

/** Lecture des entrées XML avec un budget global de caractères décompressés. */
function createEntryReader(zip: JSZip): (path: string) => Promise<string | undefined> {
  let budget = MAX_XML_TOTAL_CHARS;
  return async (path) => {
    const file = zip.file(path);
    if (!file) return undefined;
    const text = await readEntry(file, Math.min(MAX_XML_ENTRY_CHARS, budget));
    budget -= text.length;
    return text;
  };
}

type ReadXml = ReturnType<typeof createEntryReader>;

function slideNumber(path: string): number {
  return Number(/(\d+)\.xml$/.exec(path)?.[1] ?? 0);
}

async function readNotes(readXml: ReadXml, slidePath: string): Promise<string[]> {
  const relsPath = slidePath.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
  const rels = await readXml(relsPath);
  const target = rels ? /Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/.exec(rels)?.[1] : undefined;
  if (!target) return [];
  const notes = await readXml(`ppt/notesSlides/${target}`);
  // Les notes contiennent aussi le numéro de diapositive : on ignore les lignes purement numériques.
  return notes ? slideParagraphs(notes).filter((line) => !/^\d+$/.test(line)) : [];
}

/** Texte des diapositives dans l'ordre (titre en intertitre), notes du présentateur comprises. */
export async function extractPptx(bytes: Uint8Array): Promise<ExtractResponse> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new GenerationError('Ce PowerPoint est illisible ou abîmé.', 422);
  }
  const slidePaths = Object.keys(zip.files)
    .filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path))
    .sort((a, b) => slideNumber(a) - slideNumber(b));
  if (slidePaths.length === 0) throw new GenerationError('Ce fichier ne contient aucune diapositive.', 422);
  if (slidePaths.length > MAX_SLIDES) throw new GenerationError('Trop de diapositives dans ce PowerPoint.', 413);

  const readXml = createEntryReader(zip);
  const blocks: string[] = [];
  let total = 0;
  for (const path of slidePaths) {
    const xml = (await readXml(path)) ?? '';
    const [title, ...body] = slideParagraphs(xml);
    const notes = await readNotes(readXml, path);
    if (!title && notes.length === 0) continue;
    const block = [title ? `## ${title}` : null, ...body, ...notes].filter((line): line is string => line !== null).join('\n\n');
    total += block.length;
    if (total > MAX_EXTRACTED_CHARS) break;
    blocks.push(block);
  }

  const text = blocks.join('\n\n');
  if (countVisibleChars(text) === 0) {
    throw new GenerationError('Ce PowerPoint ne contient pas de texte : Carl ne lit pas encore les images.', 422);
  }
  return { text, sourceType: 'pptx', pageCount: slidePaths.length };
}
