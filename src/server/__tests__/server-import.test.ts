/**
 * @jest-environment node
 */
import type Anthropic from '@anthropic-ai/sdk';
import JSZip from 'jszip';

import { analyzeDocument } from '@/server/analysis';
import { handleAnalyze } from '@/server/analyze-handler';
import { MAX_ANALYZE_BODY_BYTES, MODELS } from '@/server/config';
import { detectKind, extractPdf, extractPptx, slideParagraphs } from '@/server/extract';
import { handleExtract } from '@/server/extract-handler';
import { buildConceptsPrompt, buildGenerationPrompt, buildTopicPrompt } from '@/server/prompts';
import { MAX_UPLOAD_BYTES, type AnalyzeRequest, type AnalyzeResponse } from '@/server/schemas';

const TOKEN = 'secret-de-test';
const AUTH = { authorization: `Bearer ${TOKEN}` };
const PDF_BYTES = new TextEncoder().encode('%PDF-1.4 contenu');
const PAGE_TEXT = 'La consolidation de la mémoire se fait pendant le sommeil profond et paradoxal. '.repeat(4);

let consoleError: jest.SpyInstance;

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  consoleError.mockRestore();
});

function textMessage(json: unknown): Partial<Anthropic.Beta.BetaMessage> {
  return {
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: JSON.stringify(json), citations: null } as Anthropic.Beta.BetaTextBlock],
  };
}

/** Faux client : répond selon le modèle demandé (Haiku pour le sujet, Sonnet pour les notions). */
function analysisClient(topic: unknown, concepts: unknown) {
  const create = jest.fn((params: { model: string }) =>
    Promise.resolve(textMessage(params.model === MODELS.topicDetection ? topic : concepts)),
  );
  return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

const REQUEST: AnalyzeRequest = { text: 'Le sommeil consolide la mémoire.', existingTopics: ['Neurosciences', 'Histoire'] };

describe('prompts', () => {
  it('gives the key concepts to the generation when there are some', () => {
    const prompt = buildGenerationPrompt({
      text: 'Texte',
      granularity: 2,
      chunkIndex: 0,
      chunkCount: 3,
      keyConcepts: [{ term: 'Potentialisation', reason: 'Réutilisée partie 4 sans définition.' }],
    });

    expect(prompt).toContain('Notions socles du document');
    expect(prompt).toContain('- Potentialisation : Réutilisée partie 4 sans définition.');
    expect(prompt).not.toContain('sans évoquer');
  });

  it('sends only the start of the text and the existing topics to the topic model', () => {
    const prompt = buildTopicPrompt({ text: 'a'.repeat(20_000), existingTopics: ['Neurosciences'] });

    expect(prompt).toContain('- Neurosciences');
    expect(prompt.length).toBeLessThan(9_000);
    expect(buildTopicPrompt({ text: 'x', existingTopics: [] })).toContain('(aucun)');
  });

  it('sends the whole text to the concepts model', () => {
    expect(buildConceptsPrompt({ text: 'a'.repeat(20_000), existingTopics: [] })).toContain('a'.repeat(20_000));
  });
});

describe('analyzeDocument', () => {
  it('asks Haiku for the topic and Sonnet for the key concepts, then reuses existing topic names', async () => {
    const { client, create } = analysisClient(
      { title: ' Sommeil et mémoire ', topicName: 'neurosciences', isExistingTopic: false, relatedTopics: ['HISTOIRE', 'Inconnu', 'Neurosciences'] },
      {
        keyConcepts: [
          { term: 'Consolidation', reason: 'Reprise dans la partie 3.' },
          { term: 'consolidation', reason: 'Doublon.' },
          { term: ' ', reason: 'Vide.' },
        ],
      },
    );

    const result = await analyzeDocument(REQUEST, { client });

    expect(result).toEqual<AnalyzeResponse>({
      title: 'Sommeil et mémoire',
      topicName: 'Neurosciences',
      isExistingTopic: true,
      relatedTopics: ['Histoire'],
      keyConcepts: [{ term: 'Consolidation', reason: 'Reprise dans la partie 3.' }],
    });
    expect(create.mock.calls.map(([params]) => params.model).sort()).toEqual([MODELS.concepts, MODELS.topicDetection].sort());
  });

  it('cancels the other call when one fails', async () => {
    let conceptsSignal: AbortSignal | undefined;
    const create = jest.fn((params: { model: string }, options?: { signal?: AbortSignal }) => {
      if (params.model === MODELS.topicDetection) return Promise.reject(new Error('panne'));
      conceptsSignal = options?.signal;
      return new Promise(() => undefined);
    });
    const client = { beta: { messages: { create } } } as unknown as Anthropic;

    await expect(analyzeDocument(REQUEST, { client })).rejects.toThrow();
    expect(conceptsSignal?.aborted).toBe(true);
  });

  it('proposes a new topic and trims what is too long', async () => {
    const { client } = analysisClient(
      { title: '', topicName: 'Chronobiologie', isExistingTopic: true, relatedTopics: [] },
      { keyConcepts: Array.from({ length: 40 }, (_, index) => ({ term: `Terme ${index}`, reason: 'r'.repeat(600) })) },
    );

    const result = await analyzeDocument(REQUEST, { client });

    expect(result).toMatchObject({ title: 'Document importé', topicName: 'Chronobiologie', isExistingTopic: false });
    expect(result.keyConcepts).toHaveLength(30);
    expect(result.keyConcepts[0].reason).toHaveLength(400);
  });
});

function postJson(path: string, body: unknown, headers: Record<string, string> = AUTH): Request {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('handleAnalyze', () => {
  const RESULT: AnalyzeResponse = { title: 'T', topicName: 'S', isExistingTopic: false, relatedTopics: [], keyConcepts: [] };

  it('returns the analysis for a valid request', async () => {
    const analyze = jest.fn(() => Promise.resolve(RESULT));

    const response = await handleAnalyze(postJson('/api/analyze', REQUEST), { analyzeDocument: analyze, appToken: TOKEN });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(RESULT);
    expect(analyze).toHaveBeenCalledWith(REQUEST, { signal: expect.any(AbortSignal) });
  });

  it.each([
    ['no token', REQUEST, {}, 401],
    ['empty text', { ...REQUEST, text: ' ' }, AUTH, 400],
    ['too many topics', { ...REQUEST, existingTopics: Array.from({ length: 201 }, (_, i) => `S${i}`) }, AUTH, 400],
    ['oversized body', { ...REQUEST, text: 'é'.repeat(MAX_ANALYZE_BODY_BYTES / 2) }, AUTH, 413],
  ])('rejects %s', async (_label, body, headers, status) => {
    const analyze = jest.fn();
    const response = await handleAnalyze(postJson('/api/analyze', body, headers), { analyzeDocument: analyze, appToken: TOKEN });

    expect(response.status).toBe(status);
    expect(analyze).not.toHaveBeenCalled();
  });

  it('hides unexpected errors', async () => {
    const analyze = jest.fn(() => Promise.reject(new Error('interne')));
    const response = await handleAnalyze(postJson('/api/analyze', REQUEST), { analyzeDocument: analyze, appToken: TOKEN });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Erreur inattendue côté serveur.' });
  });
});

describe('detectKind', () => {
  it('trusts the first bytes, not the name', () => {
    expect(detectKind(PDF_BYTES, 'cours.pptx')).toBe('pdf');
    expect(detectKind(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), 'cours.PPTX')).toBe('pptx');
    expect(() => detectKind(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), 'cours.docx')).toThrow(/PDF ou un PowerPoint/);
    expect(() => detectKind(new TextEncoder().encode('MZ'), 'cours.pdf')).toThrow(/PDF ou un PowerPoint/);
  });
});

describe('extractPdf', () => {
  it('joins the pages and tidies the spaces', async () => {
    const result = await extractPdf(PDF_BYTES, () => Promise.resolve([`  ${PAGE_TEXT}  \n\n\n\nSuite`, PAGE_TEXT]));

    expect(result).toMatchObject({ sourceType: 'pdf', pageCount: 2 });
    expect(result.text).toContain('Suite\n\n');
    expect(result.text).not.toContain('\n\n\n');
  });

  it('refuses a scanned PDF clearly', async () => {
    const pages = Array.from({ length: 10 }, () => '12');
    await expect(extractPdf(PDF_BYTES, () => Promise.resolve(pages))).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining('semble scanné'),
    });
  });

  it('explains a password-protected or broken PDF', async () => {
    const locked = Object.assign(new Error('pw'), { name: 'PasswordException' });
    await expect(extractPdf(PDF_BYTES, () => Promise.reject(locked))).rejects.toThrow(/mot de passe/);
    await expect(extractPdf(PDF_BYTES, () => Promise.reject(new Error('x')))).rejects.toThrow(/illisible/);
  });
});

function slideXml(...paragraphs: string[]): string {
  return `<p:sld><p:cSld>${paragraphs.map((text) => `<a:p><a:r><a:t>${text}</a:t></a:r></a:p>`).join('')}</p:cSld></p:sld>`;
}

async function pptxBytes(): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file('ppt/slides/slide10.xml', slideXml('Conclusion', 'Dormir après avoir appris.'));
  zip.file('ppt/slides/slide2.xml', slideXml('Le sommeil &amp; la mémoire', 'Deux phases : lent et paradoxal.'));
  zip.file('ppt/slides/_rels/slide2.xml.rels', '<Relationships><Relationship Target="../notesSlides/notesSlide1.xml"/></Relationships>');
  zip.file('ppt/notesSlides/notesSlide1.xml', slideXml('Insister sur le rôle de l’hippocampe.', '2'));
  zip.file('ppt/slides/slide3.xml', slideXml());
  return zip.generateAsync({ type: 'uint8array' });
}

describe('extractPptx', () => {
  it('reads the slides in order with their titles and speaker notes', async () => {
    const result = await extractPptx(await pptxBytes());

    expect(result).toEqual({
      sourceType: 'pptx',
      pageCount: 3,
      text: [
        '## Le sommeil & la mémoire',
        'Deux phases : lent et paradoxal.',
        'Insister sur le rôle de l’hippocampe.',
        '## Conclusion',
        'Dormir après avoir appris.',
      ].join('\n\n'),
    });
  });

  it('decodes runs split over several tags', () => {
    expect(slideParagraphs('<a:p><a:r><a:t>Mé</a:t></a:r><a:r><a:t>moire &#233;</a:t></a:r></a:p>')).toEqual(['Mémoire é']);
  });

  it('ignores entities that name no character', () => {
    expect(slideParagraphs('<a:p><a:t>a &#x110000; b &#xD800; c &#99999999;</a:t></a:p>')).toEqual([
      'a &#x110000; b &#xD800; c &#99999999;',
    ]);
  });

  it('stays fast on a trapped XML full of unclosed paragraphs', () => {
    const started = Date.now();
    expect(slideParagraphs('<a:p>'.repeat(200_000))).toEqual([]);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it('refuses a decompression bomb without inflating it', async () => {
    const zip = new JSZip();
    zip.file('ppt/slides/slide1.xml', ' '.repeat(5_000_000));
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });

    await expect(extractPptx(bytes)).rejects.toThrow(/anormalement lourde/);
  });

  it('refuses a broken or empty file', async () => {
    await expect(extractPptx(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2]))).rejects.toThrow(/illisible/);
    const empty = await new JSZip().file('ppt/presentation.xml', '<p/>').generateAsync({ type: 'uint8array' });
    await expect(extractPptx(empty)).rejects.toThrow(/aucune diapositive/);
  });
});

function upload(file: Blob | string | null, name = 'cours.pdf', headers: Record<string, string> = AUTH): Request {
  const form = new FormData();
  if (file instanceof Blob) form.append('file', file, name);
  else if (file !== null) form.append('file', file);
  return new Request('http://localhost/api/extract', { method: 'POST', headers, body: form });
}

describe('handleExtract', () => {
  const readPdfPages = jest.fn(() => Promise.resolve([PAGE_TEXT]));
  const deps = { readPdfPages, appToken: TOKEN };

  it('returns the text of an uploaded PDF', async () => {
    const response = await handleExtract(upload(new Blob([PDF_BYTES])), deps);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ sourceType: 'pdf', pageCount: 1 });
  });

  it('returns the text of an uploaded PowerPoint', async () => {
    const response = await handleExtract(upload(new Blob([(await pptxBytes()).slice()]), 'cours.pptx'), deps);

    await expect(response.json()).resolves.toMatchObject({ sourceType: 'pptx', pageCount: 3 });
  });

  it.each([
    ['no token', upload(new Blob([PDF_BYTES]), 'cours.pdf', {}), 401],
    ['no file', upload(null), 400],
    ['a text field instead of a file', upload('pas un fichier'), 400],
    ['an empty file', upload(new Blob([])), 400],
    ['another file type', upload(new Blob(['MZ binaire']), 'virus.exe'), 415],
    ['a body that is not multipart', postJson('/api/extract', { file: 'x' }), 400],
  ])('rejects %s', async (_label, request, status) => {
    expect((await handleExtract(request, deps)).status).toBe(status);
  });

  it('stops reading a body sent without a declared size once it exceeds 20 MB', async () => {
    let sent = 0;
    const chunk = new Uint8Array(1024 * 1024);
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1;
        controller.enqueue(chunk);
        if (sent > 100) controller.close();
      },
    });
    const request = new Request('http://localhost/api/extract', {
      method: 'POST',
      headers: { ...AUTH, 'content-type': 'multipart/form-data; boundary=x' },
      body,
      duplex: 'half',
    } as RequestInit);

    expect((await handleExtract(request, deps)).status).toBe(413);
    expect(sent).toBeLessThan(30);
  });

  it('rejects a declared size above 20 MB before reading it', async () => {
    const request = new Request('http://localhost/api/extract', {
      method: 'POST',
      headers: { ...AUTH, 'content-length': String(MAX_UPLOAD_BYTES * 2) },
      body: 'x',
    });

    const response = await handleExtract(request, deps);

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({ error: 'Fichier trop lourd : 20 Mo au maximum.' });
  });
});
