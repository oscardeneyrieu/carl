import {
  afterFirstReading,
  applyReview,
  INTERVAL_DAYS,
  intervalForStep,
  isMastered,
  MAX_STEP,
  type ReviewSchedule,
} from '@/lib/scheduler';
import { addDays } from '@/lib/time';

const NOW = new Date('2026-12-09T08:00:00.000Z');

function scheduleAt(step: number, lapses = 0): ReviewSchedule {
  return { step, dueAt: NOW, lastReviewedAt: null, lapses };
}

describe('intervals', () => {
  it('follows 1, 7, 30, 90, 180 and 365 days', () => {
    expect(INTERVAL_DAYS).toEqual([1, 7, 30, 90, 180, 365]);
    expect(MAX_STEP).toBe(6);
    expect([1, 2, 3, 4, 5, 6].map(intervalForStep)).toEqual([1, 7, 30, 90, 180, 365]);
  });

  it('rejects a step outside 1 to 6', () => {
    expect(() => intervalForStep(0)).toThrow(RangeError);
    expect(() => intervalForStep(7)).toThrow(RangeError);
  });
});

describe('afterFirstReading', () => {
  it('moves a question to step 1, due the next day', () => {
    expect(afterFirstReading(NOW)).toEqual({ step: 1, dueAt: addDays(NOW, 1) });
  });
});

describe('applyReview', () => {
  it.each([
    [1, 2, 7],
    [2, 3, 30],
    [3, 4, 90],
    [4, 5, 180],
    [5, 6, 365],
  ])('known at step %i: step %i, due in %i days', (step, nextStep, days) => {
    expect(applyReview(scheduleAt(step, 2), 'known', NOW)).toEqual({
      step: nextStep,
      dueAt: addDays(NOW, days),
      lastReviewedAt: NOW,
      lapses: 2,
    });
  });

  it('masters a question known at the 365-day step: no more reminder', () => {
    const mastered = applyReview(scheduleAt(MAX_STEP), 'known', NOW);

    expect(mastered).toEqual({ step: MAX_STEP, dueAt: null, lastReviewedAt: NOW, lapses: 0 });
    expect(isMastered(mastered)).toBe(true);
  });

  it.each([1, 4, MAX_STEP])('unknown at step %i: back to step 1, due tomorrow, one more lapse', (step) => {
    expect(applyReview(scheduleAt(step, 3), 'unknown', NOW)).toEqual({
      step: 1,
      dueAt: addDays(NOW, 1),
      lastReviewedAt: NOW,
      lapses: 4,
    });
  });

  it('treats a never-read question known as a first reading', () => {
    expect(applyReview(scheduleAt(0), 'known', NOW)).toMatchObject({ step: 1, dueAt: addDays(NOW, 1) });
  });

  it('does not mutate the given schedule', () => {
    const before = scheduleAt(2);
    const copy = { ...before };

    applyReview(before, 'unknown', NOW);

    expect(before).toEqual(copy);
  });
});

describe('isMastered', () => {
  it('is false while a review is planned or before the last step', () => {
    expect(isMastered({ step: MAX_STEP, dueAt: NOW })).toBe(false);
    expect(isMastered({ step: 3, dueAt: null })).toBe(false);
  });
});
