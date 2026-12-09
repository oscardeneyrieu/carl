import { act, renderHook } from '@testing-library/react-native';

import type { DueQuestion } from '@/db/repositories';
import { useReviewSession } from '@/features/review/use-review-session';

function due(id: number): DueQuestion {
  return {
    id,
    prompt: `Q${id}`,
    answer: `R${id}`,
    step: 1,
    topicName: 'Sujet',
    documentTitle: 'Doc',
    sectionTitle: 'Partie',
  };
}

const QUESTIONS = [due(1), due(2), due(3)];
const reverse = <T,>(items: readonly T[]): T[] => [...items].reverse();

async function setup() {
  const record = jest.fn();
  const onFinish = jest.fn();
  const view = await renderHook(() => useReviewSession({ record, onFinish, shuffle: reverse }));
  return { record, onFinish, view };
}

describe('useReviewSession', () => {
  it('starts idle, then runs the shuffled snapshot one question at a time', async () => {
    const { record, view } = await setup();
    expect(view.result.current.status).toBe('idle');

    await act(() => view.result.current.start(QUESTIONS));

    expect(view.result.current).toMatchObject({ status: 'running', index: 0, count: 3, revealed: false });
    expect(view.result.current.question?.id).toBe(3);

    await act(() => view.result.current.answer('known'));
    expect(record).not.toHaveBeenCalled();

    await act(() => view.result.current.reveal());
    expect(view.result.current.revealed).toBe(true);
    await act(() => view.result.current.answer('known'));

    expect(record).toHaveBeenCalledWith(3, 'known');
    expect(view.result.current).toMatchObject({ index: 1, revealed: false });
    expect(view.result.current.question?.id).toBe(2);
  });

  it('counts known and unknown answers and finishes after the last one', async () => {
    const { record, onFinish, view } = await setup();
    await act(() => view.result.current.start(QUESTIONS));

    for (const result of ['known', 'unknown', 'known'] as const) {
      await act(() => view.result.current.reveal());
      await act(() => view.result.current.answer(result));
    }

    expect(record).toHaveBeenCalledTimes(3);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(view.result.current).toMatchObject({ status: 'finished', known: 2, unknown: 1, question: null });

    await act(() => view.result.current.reset());
    expect(view.result.current.status).toBe('idle');
  });

  it('records a double tap on an answer only once', async () => {
    const { record, view } = await setup();
    await act(() => view.result.current.start(QUESTIONS));
    await act(() => view.result.current.reveal());

    await act(() => {
      const { answer } = view.result.current;
      answer('known');
      answer('known');
    });

    expect(record).toHaveBeenCalledTimes(1);
    expect(view.result.current).toMatchObject({ index: 1, known: 1 });
  });

  it('ignores a start with nothing due', async () => {
    const { view } = await setup();

    await act(() => view.result.current.start([]));

    expect(view.result.current.status).toBe('idle');
  });
});
