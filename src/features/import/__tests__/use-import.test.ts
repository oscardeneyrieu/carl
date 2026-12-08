import { act, renderHook } from '@testing-library/react-native';

import { getReadingDocument, listDocuments } from '@/db/repositories';
import type { CarlDb } from '@/db/types';
import type { GenerateRequest } from '@/server/schemas';
import { createTestDb } from '@/test-utils/test-db';

import { useImport } from '../use-import';

const NOW = new Date('2026-12-09T08:00:00Z');
const LONG_TEXT = Array.from({ length: 3 }, (_, i) => `${Array.from({ length: 1499 }, () => `m${i}`).join(' ')}.`).join(
  '\n\n',
);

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

  beforeEach(() => {
    db = createTestDb();
  });

  it('generates every chunk, saves the document and calls onDone', async () => {
    const generate = jest.fn((request: GenerateRequest) => Promise.resolve(partFor(request)));
    const onDone = jest.fn();
    const { result } = await renderHook(() => useImport(db, generate, { onDone, now }));

    await act(async () => {
      result.current.start({ text: LONG_TEXT, title: '  ', granularity: 2 });
    });

    expect(generate).toHaveBeenCalledTimes(3);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(result.current.state).toEqual({ status: 'idle' });
    const document = getReadingDocument(db, onDone.mock.calls[0][0]);
    expect(document?.title).toBe('m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0…');
    expect(document?.sections.map((s) => s.title)).toEqual(['Partie 1', 'Partie 2', 'Partie 3']);
  });

  it('shows progress chunk by chunk', async () => {
    const pending = deferred<ReturnType<typeof partFor>>();
    const generate = jest.fn(() => pending.promise);
    const { result } = await renderHook(() => useImport(db, generate, { onDone: jest.fn(), now }));

    await act(async () => {
      result.current.start({ text: 'Un texte court.', title: 'Titre', granularity: 1 });
    });

    expect(result.current.state).toEqual({ status: 'running', current: 1, total: 1 });
    await act(async () => pending.resolve(partFor({ text: '', granularity: 1, chunkIndex: 0, chunkCount: 1 })));
  });

  it('stops on a failed chunk and resumes there on retry', async () => {
    const generate = jest
      .fn((request: GenerateRequest) => Promise.resolve(partFor(request)))
      .mockImplementationOnce((request: GenerateRequest) => Promise.resolve(partFor(request)))
      .mockImplementationOnce(() => Promise.reject(new Error('Serveur injoignable')));
    const onDone = jest.fn();
    const { result } = await renderHook(() => useImport(db, generate, { onDone, now }));

    await act(async () => {
      result.current.start({ text: LONG_TEXT, title: 'Long', granularity: 2 });
    });
    expect(result.current.state).toEqual({ status: 'error', stage: 'generation', message: 'Serveur injoignable', current: 2, total: 3 });

    await act(async () => {
      result.current.retry();
    });

    expect(generate.mock.calls.map(([request]) => request.chunkIndex)).toEqual([0, 1, 1, 2]);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(getReadingDocument(db, onDone.mock.calls[0][0])?.sections).toHaveLength(3);
  });

  it('refuses an empty text', async () => {
    const generate = jest.fn();
    const { result } = await renderHook(() => useImport(db, generate, { onDone: jest.fn(), now }));

    await act(async () => {
      result.current.start({ text: '   ', title: '', granularity: 2 });
    });

    expect(result.current.state).toMatchObject({ status: 'error', message: 'Le texte est vide.' });
    expect(generate).not.toHaveBeenCalled();
  });

  it('cancels a running import without saving anything', async () => {
    const pending = deferred<ReturnType<typeof partFor>>();
    const onDone = jest.fn();
    const { result } = await renderHook(() => useImport(db, () => pending.promise, { onDone, now }));

    await act(async () => {
      result.current.start({ text: 'Un texte.', title: '', granularity: 2 });
    });
    await act(async () => {
      result.current.cancel();
    });
    await act(async () => pending.resolve(partFor({ text: '', granularity: 2, chunkIndex: 0, chunkCount: 1 })));

    expect(result.current.state).toEqual({ status: 'idle' });
    expect(onDone).not.toHaveBeenCalled();
    expect(listDocuments(db)).toEqual([]);
  });

  it('ignores a failure that arrives after cancelling', async () => {
    const pending = deferred<ReturnType<typeof partFor>>();
    const { result } = await renderHook(() => useImport(db, () => pending.promise, { onDone: jest.fn(), now }));

    await act(async () => {
      result.current.start({ text: 'Un texte.', title: '', granularity: 2 });
    });
    await act(async () => result.current.cancel());
    await act(async () => pending.reject(new Error('trop tard')));

    expect(result.current.state).toEqual({ status: 'idle' });
  });

  it('keeps generated parts when saving fails, and retry only saves again', async () => {
    const generate = jest.fn((request: GenerateRequest) => Promise.resolve(partFor(request)));
    const onDone = jest.fn();
    let failSave = true;
    const flakyDb = new Proxy(db, {
      get(target, property, receiver) {
        if (property === 'transaction' && failSave) {
          return () => {
            throw new Error('disque plein');
          };
        }
        return Reflect.get(target, property, receiver);
      },
    });
    const { result } = await renderHook(() => useImport(flakyDb, generate, { onDone, now }));

    await act(async () => {
      result.current.start({ text: 'Un texte.', title: 'T', granularity: 2 });
    });
    expect(result.current.state).toMatchObject({ status: 'error', stage: 'save', message: 'Enregistrement impossible sur le téléphone.' });

    failSave = false;
    await act(async () => result.current.retry());

    expect(generate).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
