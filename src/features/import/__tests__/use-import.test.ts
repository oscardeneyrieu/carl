import { act, renderHook } from '@testing-library/react-native';

import { findOrCreateTopic, getReadingDocument, listDocuments, listLinkedTopicNames } from '@/db/repositories';
import { documents } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import type { AnalyzeRequest, AnalyzeResponse, GenerateRequest } from '@/server/schemas';
import { createTestDb } from '@/test-utils/test-db';

import { useImport, type ImportRequest } from '../use-import';

const NOW = new Date('2026-12-09T08:00:00Z');
const LONG_TEXT = Array.from({ length: 3 }, (_, i) => `${Array.from({ length: 1499 }, () => `m${i}`).join(' ')}.`).join(
  '\n\n',
);
const REQUEST: ImportRequest = { text: LONG_TEXT, granularity: 2, sourceType: 'pdf', fallbackTitle: 'cours' };
const ANALYSIS: AnalyzeResponse = {
  title: 'Les volcans',
  topicName: 'Géologie',
  isExistingTopic: true,
  relatedTopics: ['Chimie'],
  keyConcepts: [{ term: 'magma', reason: 'repris dans tout le document' }],
};

function partFor(request: GenerateRequest) {
  return { parts: [{ title: `Partie ${request.chunkIndex + 1}`, content: 'Texte', questions: [{ prompt: 'Q ?', answer: 'R.' }] }] };
}

/** Une promesse que le test résout à la main. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useImport', () => {
  let db: CarlDb;
  const now = () => NOW;
  let analyze: jest.Mock<Promise<AnalyzeResponse>, [AnalyzeRequest, AbortSignal?]>;
  let generate: jest.Mock<Promise<ReturnType<typeof partFor>>, [GenerateRequest, AbortSignal?]>;

  beforeEach(() => {
    db = createTestDb();
    findOrCreateTopic(db, 'Géologie', NOW);
    findOrCreateTopic(db, 'Chimie', NOW);
    analyze = jest.fn((_request: AnalyzeRequest, _signal?: AbortSignal) => Promise.resolve(ANALYSIS));
    generate = jest.fn((request: GenerateRequest, _signal?: AbortSignal) => Promise.resolve(partFor(request)));
  });

  async function startImport(onDone = jest.fn()) {
    const hook = await renderHook(() => useImport(db, { analyze, generate }, { onDone, now }));
    await act(async () => {
      hook.result.current.start(REQUEST);
    });
    return { ...hook, onDone };
  }

  it('analyses the whole text, then generates each chunk with the key concepts', async () => {
    const { result } = await startImport();

    expect(analyze).toHaveBeenCalledWith({ text: LONG_TEXT, existingTopics: ['Géologie', 'Chimie'] }, expect.anything());
    expect(generate).toHaveBeenCalledTimes(3);
    expect(generate.mock.calls.map(([request]) => request.keyConcepts)).toEqual([
      ANALYSIS.keyConcepts,
      ANALYSIS.keyConcepts,
      ANALYSIS.keyConcepts,
    ]);
    expect(result.current.state).toEqual({
      status: 'confirm',
      proposal: { title: 'Les volcans', topicName: 'Géologie', relatedTopics: ['Chimie'], existingTopics: ['Géologie', 'Chimie'] },
    });
  });

  it('saves the confirmed choice: title, new topic linked to existing ones, source type', async () => {
    const { result, onDone } = await startImport();

    await act(async () => {
      result.current.confirm({ title: '  Volcans actifs ', topicName: 'Volcanologie', relatedTopics: ['Géologie'] });
    });

    expect(result.current.state).toEqual({ status: 'idle' });
    const documentId = onDone.mock.calls[0][0] as number;
    const document = getReadingDocument(db, documentId);
    expect(document).toMatchObject({ title: 'Volcans actifs', topicName: 'Volcanologie' });
    expect(document?.sections.map((section) => section.title)).toEqual(['Partie 1', 'Partie 2', 'Partie 3']);
    expect(db.select({ sourceType: documents.sourceType }).from(documents).get()).toEqual({ sourceType: 'pdf' });
    const volcanologie = findOrCreateTopic(db, 'Volcanologie', NOW);
    expect(listLinkedTopicNames(db, volcanologie.id)).toEqual(['Géologie']);
  });

  it('falls back to the proposed title when the title is cleared', async () => {
    const { result, onDone } = await startImport();

    await act(async () => {
      result.current.confirm({ title: ' ', topicName: 'Géologie', relatedTopics: [] });
    });

    expect(getReadingDocument(db, onDone.mock.calls[0][0] as number)?.title).toBe('Les volcans');
  });

  it('shows the analysis step, then the chunk progress', async () => {
    const analysis = deferred<AnalyzeResponse>();
    const chunk = deferred<ReturnType<typeof partFor>>();
    analyze.mockImplementation(() => analysis.promise);
    generate.mockImplementation(() => chunk.promise);
    const { result } = await startImport();

    expect(result.current.state).toEqual({ status: 'analyzing' });
    await act(async () => analysis.resolve(ANALYSIS));
    expect(result.current.state).toEqual({ status: 'generating', current: 1, total: 3 });
  });

  it('retries a failed analysis without generating anything yet', async () => {
    analyze.mockRejectedValueOnce(new Error('Serveur saturé'));
    const { result } = await startImport();

    expect(result.current.state).toMatchObject({ status: 'error', stage: 'analysis', message: 'Serveur saturé' });
    expect(generate).not.toHaveBeenCalled();

    await act(async () => result.current.retry());
    expect(analyze).toHaveBeenCalledTimes(2);
    expect(result.current.state.status).toBe('confirm');
  });

  it('resumes at the failed chunk without analysing again', async () => {
    generate.mockImplementation((request: GenerateRequest) =>
      request.chunkIndex === 1 ? Promise.reject(new Error('Coupure')) : Promise.resolve(partFor(request)),
    );
    const { result } = await startImport();
    expect(result.current.state).toEqual({ status: 'error', stage: 'generation', message: 'Coupure', current: 2, total: 3 });

    generate.mockImplementation((request: GenerateRequest) => Promise.resolve(partFor(request)));
    await act(async () => result.current.retry());

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls.map(([request]) => request.chunkIndex)).toEqual([0, 1, 1, 2]);
    expect(result.current.state.status).toBe('confirm');
  });

  it('refuses an empty text', async () => {
    const hook = await renderHook(() => useImport(db, { analyze, generate }, { onDone: jest.fn(), now }));

    await act(async () => hook.result.current.start({ ...REQUEST, text: '   ' }));

    expect(hook.result.current.state).toMatchObject({ status: 'error', message: 'Le texte est vide.' });
    expect(analyze).not.toHaveBeenCalled();
  });

  it('cancels a running import without saving anything, and ignores a late answer', async () => {
    const chunk = deferred<ReturnType<typeof partFor>>();
    generate.mockImplementation(() => chunk.promise);
    const { result } = await startImport();

    await act(async () => result.current.cancel());
    await act(async () => chunk.reject(new Error('trop tard')));

    expect(result.current.state).toEqual({ status: 'idle' });
    expect(listDocuments(db)).toEqual([]);
  });

  it('stays on the confirmation with a message when saving fails', async () => {
    const { result, onDone } = await startImport();
    const transaction = jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disque plein');
    });

    await act(async () => result.current.confirm({ title: 'T', topicName: 'Géologie', relatedTopics: [] }));

    expect(result.current.state).toMatchObject({ status: 'confirm', saveError: expect.stringMatching(/Enregistrement impossible/) });
    expect(onDone).not.toHaveBeenCalled();
    transaction.mockRestore();

    await act(async () => result.current.confirm({ title: 'T', topicName: 'Géologie', relatedTopics: [] }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
