import { listDocuments } from '@/db/repositories';
import { createTestDb } from '@/test-utils/test-db';

import { ChunkFailedError, generateAllChunks, saveImportedDocument } from '../run-import';

const part = (title: string) => ({ title, content: `${title} contenu`, questions: [{ prompt: `${title} ?`, answer: 'R.' }] });

describe('generateAllChunks', () => {
  it('sends chunks in order with their position and concatenates the parts', async () => {
    const generate = jest.fn((request: { chunkIndex: number }) =>
      Promise.resolve({ parts: [part(`P${request.chunkIndex}`)] }),
    );
    const onProgress = jest.fn();

    const parts = await generateAllChunks({ chunks: ['a', 'b', 'c'], granularity: 3, generate, onProgress });

    expect(parts.map((p) => p.title)).toEqual(['P0', 'P1', 'P2']);
    expect(onProgress.mock.calls).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
    expect(generate).toHaveBeenNthCalledWith(2, { text: 'b', granularity: 3, chunkIndex: 1, chunkCount: 3 }, undefined);
  });

  it('reports the failed chunk with the parts obtained so far', async () => {
    const generate = jest
      .fn()
      .mockResolvedValueOnce({ parts: [part('P0')] })
      .mockRejectedValueOnce(new Error('Trop de demandes'));

    const failure = await generateAllChunks({
      chunks: ['a', 'b', 'c'],
      granularity: 2,
      generate,
      onProgress: jest.fn(),
    }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ChunkFailedError);
    expect(failure).toMatchObject({ failedIndex: 1, message: 'Trop de demandes' });
    expect((failure as ChunkFailedError).partsSoFar.map((p) => p.title)).toEqual(['P0']);
  });

  it('resumes from a given chunk, keeping earlier parts', async () => {
    const generate = jest.fn(() => Promise.resolve({ parts: [part('P2')] }));

    const parts = await generateAllChunks({
      chunks: ['a', 'b', 'c'],
      granularity: 2,
      startIndex: 2,
      previousParts: [part('P0'), part('P1')],
      generate,
      onProgress: jest.fn(),
    });

    expect(generate).toHaveBeenCalledTimes(1);
    expect(parts.map((p) => p.title)).toEqual(['P0', 'P1', 'P2']);
  });

  it('gives a generic message for non-Error failures', () => {
    expect(new ChunkFailedError('oups', 0, []).message).toBe('Erreur inconnue.');
  });
});

describe('saveImportedDocument', () => {
  const base = { title: 'Notes', granularity: 1, sourceType: 'text', relatedTopics: [] } as const;

  it('stores the document in the chosen topic', () => {
    const db = createTestDb();

    saveImportedDocument(db, { ...base, topicName: 'Biologie', parts: [part('A'), part('B')] }, new Date());

    expect(listDocuments(db)[0]).toMatchObject({ title: 'Notes', topicName: 'Biologie', sectionCount: 2, questionCount: 2 });
  });

  it('falls back to « À classer » without a topic name', () => {
    const db = createTestDb();

    saveImportedDocument(db, { ...base, topicName: '  ', parts: [part('A')] }, new Date());

    expect(listDocuments(db)[0].topicName).toBe('À classer');
  });
});
