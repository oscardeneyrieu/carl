import { act, renderHook } from '@testing-library/react-native';

import type { ReadingDocument, ReadingSection } from '@/db/repositories';

import { firstUnreadIndex, useReadingSession } from '../use-reading-session';

function section(id: number, questionCount: number, read = false): ReadingSection {
  return {
    id,
    order: id,
    title: `Partie ${id}`,
    content: 'Texte',
    read,
    questions: Array.from({ length: questionCount }, (_, i) => ({ id: id * 10 + i, prompt: `Q${i}`, answer: `R${i}` })),
  };
}

function documentWith(sections: ReadingSection[]): ReadingDocument {
  return { id: 1, title: 'Doc', topicName: 'Sujet', remindersStarted: false, sections };
}

/** Rend le hook avec un document qui se met à jour comme la base : markRead marque la partie lue. */
async function renderSession(initial: ReadingDocument | null) {
  let document = initial;
  const markRead = jest.fn((sectionId: number) => {
    if (!document) return;
    document = {
      ...document,
      sections: document.sections.map((part) => (part.id === sectionId ? { ...part, read: true } : part)),
    };
  });
  const hook = await renderHook(() => useReadingSession(document, markRead));
  const act$ = async (action: () => void) => {
    await act(async () => action());
    await hook.rerender({});
  };
  return { ...hook, markRead, run: act$ };
}

describe('firstUnreadIndex', () => {
  it('finds the first unread part, or the end when everything is read', () => {
    expect(firstUnreadIndex(documentWith([section(1, 1, true), section(2, 1)]))).toBe(1);
    expect(firstUnreadIndex(documentWith([section(1, 1, true)]))).toBe(1);
    expect(firstUnreadIndex(null)).toBe(0);
  });
});

describe('useReadingSession', () => {
  it('shows the read parts and the current one, with its box closed', async () => {
    const { result } = await renderSession(documentWith([section(1, 2, true), section(2, 3), section(3, 1)]));

    expect(result.current.visibleSections.map((part) => part.id)).toEqual([1, 2]);
    expect(result.current.current?.id).toBe(2);
    expect(result.current.boxOpen).toBe(false);
    expect(result.current.question).toBeNull();
    expect(result.current.finished).toBe(false);
  });

  it('opens the box, asks each question, then marks the part read and moves on', async () => {
    const { result, markRead, run } = await renderSession(documentWith([section(1, 2), section(2, 1)]));

    await run(() => result.current.openBox());
    expect(result.current).toMatchObject({ boxOpen: true, questionIndex: 0, questionCount: 2, revealed: false });
    expect(result.current.question?.prompt).toBe('Q0');

    await run(() => result.current.reveal());
    expect(result.current.revealed).toBe(true);
    await run(() => result.current.answer());
    expect(result.current).toMatchObject({ questionIndex: 1, revealed: false });
    await run(() => result.current.answer());

    expect(markRead).toHaveBeenCalledWith(1);
    expect(result.current.boxOpen).toBe(false);
    expect(result.current.current?.id).toBe(2);
    expect(result.current.visibleSections).toHaveLength(2);
  });

  it('finishes a part without questions straight away', async () => {
    const { result, markRead, run } = await renderSession(documentWith([section(1, 0)]));

    await run(() => result.current.openBox());

    expect(markRead).toHaveBeenCalledWith(1);
    expect(result.current.finished).toBe(true);
    expect(result.current.visibleSections).toHaveLength(1);
  });

  it('closes the box without marking anything', async () => {
    const { result, markRead, run } = await renderSession(documentWith([section(1, 2)]));
    await run(() => result.current.openBox());

    await run(() => result.current.closeBox());

    expect(result.current.boxOpen).toBe(false);
    expect(markRead).not.toHaveBeenCalled();
  });

  it('stays on a valid question, answer hidden, when the current one is deleted', async () => {
    let document = documentWith([section(1, 3)]);
    const { result, rerender } = await renderHook(() => useReadingSession(document, jest.fn()));
    await act(async () => result.current.openBox());
    await act(async () => result.current.answer());
    await act(async () => result.current.answer());
    await act(async () => result.current.reveal());

    document = documentWith([{ ...section(1, 3), questions: section(1, 3).questions.slice(0, 2) }]);
    await rerender({});

    expect(result.current.question?.prompt).toBe('Q1');
    expect(result.current.revealed).toBe(false);
  });

  it('is not finished for a missing document', async () => {
    const { result } = await renderSession(null);
    expect(result.current).toMatchObject({ finished: false, current: null, visibleSections: [] });
  });

  it('is finished when every part is read', async () => {
    const { result } = await renderSession(documentWith([section(1, 1, true)]));
    expect(result.current).toMatchObject({ finished: true, current: null });
  });
});
