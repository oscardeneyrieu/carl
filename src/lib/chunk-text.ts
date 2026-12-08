/**
 * Découpage côté app d'un long texte en morceaux envoyés un par un à /api/generate.
 * Ordre de préférence des coupures : avant un titre, entre paragraphes, entre lignes,
 * en fin de phrase. Couper au milieu d'une phrase n'arrive que pour une « phrase »
 * sans ponctuation plus longue qu'un morceau entier. Un morceau respecte aussi une
 * limite en caractères (texte sans espaces, URL, tableaux…), celle du serveur.
 */

import { MAX_CHUNK_CHARS } from '@/server/schemas';

/** ~1 500 mots : assez de contexte pour bien découper, assez court pour une seule réponse. */
export const DEFAULT_MAX_WORDS = 1500;
export const DEFAULT_MAX_CHARS = MAX_CHUNK_CHARS;
const TITLE_MAX_LENGTH = 60;
const DEFAULT_TITLE = 'Texte importé';

const HEADING = /^#{1,6}\s/;
const SENTENCE_END = /[.!?…][»"”’)\]]*$/;
const CLOSING_ONLY = /^[»"”’)\]]+$/;

interface Unit {
  text: string;
  words: number;
  chars: number;
  /** Séparateur à placer avant ce morceau s'il suit un autre morceau dans le même lot. */
  separator: string;
  heading: boolean;
}

export interface ChunkOptions {
  maxWords?: number;
  maxChars?: number;
}

interface Limits {
  maxWords: number;
  maxChars: number;
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function unitOf(text: string, separator: string, heading: boolean): Unit {
  return { text, words: countWords(text), chars: text.length, separator, heading };
}

function fits(unit: Unit, { maxWords, maxChars }: Limits): boolean {
  return unit.words <= maxWords && unit.chars <= maxChars;
}

/** Paragraphes séparés par une ligne vide ; un titre commence toujours un nouveau bloc. */
function splitBlocks(text: string): string[] {
  return text
    .split(/\n[ \t]*\n/)
    .flatMap((paragraph) => {
      const blocks: string[][] = [];
      for (const line of paragraph.split('\n')) {
        if (blocks.length === 0 || HEADING.test(line)) blocks.push([line]);
        else blocks[blocks.length - 1].push(line);
      }
      return blocks.map((lines) => lines.join('\n').trim());
    })
    .filter(Boolean);
}

/** Phrases d'une ligne (les guillemets fermants isolés restent avec leur phrase). */
function splitSentences(line: string): string[] {
  const sentences: string[][] = [];
  let current: string[] = [];
  for (const word of line.split(/\s+/).filter(Boolean)) {
    if (current.length === 0 && CLOSING_ONLY.test(word) && sentences.length > 0) {
      sentences[sentences.length - 1].push(word);
      continue;
    }
    current.push(word);
    if (SENTENCE_END.test(word)) {
      sentences.push(current);
      current = [];
    }
  }
  if (current.length > 0) sentences.push(current);
  return sentences.map((words) => words.join(' '));
}

function sliceWords(text: string, maxWords: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const slices: string[] = [];
  for (let start = 0; start < words.length; start += maxWords) {
    slices.push(words.slice(start, start + maxWords).join(' '));
  }
  return slices;
}

function sliceChars(text: string, maxChars: number): string[] {
  const slices: string[] = [];
  for (let start = 0; start < text.length; start += maxChars) slices.push(text.slice(start, start + maxChars));
  return slices;
}

/** Réduit un texte sous les limites, du découpage le plus doux au plus brutal. */
function splitOversized(text: string, separator: string, limits: Limits): Unit[] {
  const levels: { split: (value: string) => string[]; separator: string }[] = [
    { split: (value) => value.split('\n'), separator: '\n' },
    { split: splitSentences, separator: ' ' },
    { split: (value) => sliceWords(value, limits.maxWords), separator: ' ' },
    { split: (value) => sliceChars(value, limits.maxChars), separator: '' },
  ];

  const refine = (value: string, ownSeparator: string, level: number): Unit[] => {
    const unit = unitOf(value, ownSeparator, false);
    if (fits(unit, limits) || level >= levels.length) return [unit];
    const { split, separator: childSeparator } = levels[level];
    return split(value)
      .map((piece) => piece.trim())
      .filter(Boolean)
      .flatMap((piece, index) => refine(piece, index === 0 ? ownSeparator : childSeparator, level + 1));
  };

  return refine(text, separator, 0);
}

function toUnits(text: string, limits: Limits): Unit[] {
  return splitBlocks(text).flatMap((block) => {
    const unit = unitOf(block, '\n\n', HEADING.test(block));
    if (fits(unit, limits)) return [unit];
    const [first, ...rest] = splitOversized(block, '\n\n', limits);
    return [{ ...first, heading: unit.heading }, ...rest];
  });
}

function joinUnits(units: readonly Unit[]): string {
  return units.map((unit, index) => (index === 0 ? unit.text : unit.separator + unit.text)).join('');
}

export function chunkText(
  text: string,
  { maxWords = DEFAULT_MAX_WORDS, maxChars = DEFAULT_MAX_CHARS }: ChunkOptions = {},
): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const chunks: string[] = [];
  let current: Unit[] = [];
  let words = 0;
  let chars = 0;

  for (const unit of toUnits(normalized, { maxWords, maxChars })) {
    const wouldOverflow = words + unit.words > maxWords || chars + unit.separator.length + unit.chars > maxChars;
    const headingBreak = unit.heading && words >= maxWords / 2;
    if (current.length > 0 && (wouldOverflow || headingBreak)) {
      chunks.push(joinUnits(current));
      current = [];
      words = 0;
      chars = 0;
    }
    chars += (current.length > 0 ? unit.separator.length : 0) + unit.chars;
    current = [...current, unit];
    words += unit.words;
  }
  if (current.length > 0) chunks.push(joinUnits(current));
  return chunks;
}

function stripMarkdown(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^>\s*/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/[*_`]/g, '')
    .trim();
}

/** Titre par défaut d'un texte : son premier titre markdown, sinon sa première ligne raccourcie. */
export function deriveTitle(text: string): string {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const source = lines.find((line) => HEADING.test(line)) ?? lines[0];
  const title = source ? stripMarkdown(source) : '';
  if (!title) return DEFAULT_TITLE;
  if (title.length <= TITLE_MAX_LENGTH) return title;

  const cut = title.slice(0, TITLE_MAX_LENGTH - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
