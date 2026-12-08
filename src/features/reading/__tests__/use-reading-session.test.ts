import { act, renderHook } from '@testing-library/react-native';

import type { ReadingDocument, ReadingSection } from '@/db/repositories';

import { initialPosition, useReadingSession } from '../use-reading-session';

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
  return { id: 1, title: 'Doc', topicName: 'Sujet', sections };
}

describe('initialPosition', () => {
  it('starts at the first unread part', () => {
    expect(initialPosition(documentWith([section(1, 1, true), section(2, 1)]))).toMatchObject({
      sectionIndex: 1,
      phase: 'text',
    });
  });

  it('shows the end when everything is read or the document is missing', () => {
    expect(initialPosition(documentWith([section(1, 1, true)])).phase).toBe('finished');
    expect(initialPosition(null).phase).toBe('finished');
  });
});

describe('useReadingSession', () => {
  it('walks text → questions → next part, marking each part read', async () => {
    const markRead = jest.fn();
    const document = documentWith([section(1, 2), section(2, 1)]);
    const { result } = await renderHook(() => useReadingSession(document, markRead));

    expect(result.current).toMatchObject({ phase: 'text', sectionIndex: 0, sectionCount: 2, question: null });

    await act(async () => result.current.startQuestions());
    expect(result.current).toMatchObject({ phase: 'questions', questionIndex: 0, questionCount: 2, revealed: false });
    expect(result.current.question?.prompt).toBe('Q0');

    await act(async () => result.current.reveal());
    expect(result.current.revealed).toBe(true);

    await act(async () => result.current.answer());
    expect(result.current).toMatchObject({ questionIndex: 1, revealed: false });
    expect(markRead).not.toHaveBeenCalled();

    await act(async () => result.current.answer());
    expect(markRead).toHaveBeenCalledWith(1);
    expect(result.current).toMatchObject({ phase: 'text', sectionIndex: 1 });

    await act(async () => result.current.startQuestions());
    await act(async () => result.current.answer());
    expect(markRead).toHaveBeenLastCalledWith(2);
    expect(result.current.phase).toBe('finished');

    await act(async () => result.current.restart());
    expect(result.current).toMatchObject({ phase: 'text', sectionIndex: 0 });
  });

  it('skips the questions of a part that has none', async () => {
    const markRead = jest.fn();
    const { result } = await renderHook(() => useReadingSession(documentWith([section(1, 0), section(2, 1)]), markRead));

    await act(async () => result.current.startQuestions());

    expect(markRead).toHaveBeenCalledWith(1);
    expect(result.current).toMatchObject({ phase: 'text', sectionIndex: 1 });
  });

  it('stays on a valid question when the current one is deleted', async () => {
    const markRead = jest.fn();
    const full = documentWith([section(1, 2)]);
    const { result, rerender } = await renderHook(({ doc }: { doc: ReadingDocument }) => useReadingSession(doc, markRead), {
      initialProps: { doc: full },
    });
    await act(async () => result.current.startQuestions());
    await act(async () => result.current.answer());

    const withoutLast = documentWith([{ ...full.sections[0], questions: full.sections[0].questions.slice(0, 1) }]);
    await rerender({ doc: withoutLast });

    expect(result.current.question?.prompt).toBe('Q0');
  });

  it('hides the answer of the question that replaces a deleted, revealed one', async () => {
    const full = documentWith([section(1, 2)]);
    const { result, rerender } = await renderHook(({ doc }: { doc: ReadingDocument }) => useReadingSession(doc, jest.fn()), {
      initialProps: { doc: full },
    });
    await act(async () => result.current.startQuestions());
    await act(async () => result.current.reveal());
    expect(result.current.revealed).toBe(true);

    await rerender({ doc: documentWith([{ ...full.sections[0], questions: full.sections[0].questions.slice(1) }]) });

    expect(result.current).toMatchObject({ phase: 'questions', revealed: false });
    expect(result.current.question?.prompt).toBe('Q1');
  });

  it('falls back to the text phase when the last question of a part is deleted', async () => {
    const markRead = jest.fn();
    const full = documentWith([section(1, 1), section(2, 1)]);
    const { result, rerender } = await renderHook(({ doc }: { doc: ReadingDocument }) => useReadingSession(doc, markRead), {
      initialProps: { doc: full },
    });
    await act(async () => result.current.startQuestions());

    await rerender({ doc: documentWith([{ ...full.sections[0], questions: [] }, full.sections[1]]) });
    expect(result.current).toMatchObject({ phase: 'text', question: null, questionCount: 0 });

    await act(async () => result.current.startQuestions());
    expect(markRead).toHaveBeenCalledWith(1);
    expect(result.current).toMatchObject({ phase: 'text', sectionIndex: 1 });
  });

  it('is finished for a missing document', async () => {
    const { result } = await renderHook(() => useReadingSession(null, jest.fn()));

    expect(result.current).toMatchObject({ phase: 'finished', section: null, sectionCount: 0 });
    await act(async () => result.current.startQuestions());
    expect(result.current.phase).toBe('finished');
  });
});
