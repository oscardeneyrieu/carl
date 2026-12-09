import {
  afterFirstReading,
  applyReview,
  DEFAULT_PLAN,
  plannedIntervals,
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
    expect([1, 2, 3, 4, 5, 6].map((step) => intervalForStep(step))).toEqual([1, 7, 30, 90, 180, 365]);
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
  it('is false while a review is planned or before the first reading', () => {
    expect(isMastered({ step: MAX_STEP, dueAt: NOW })).toBe(false);
    expect(isMastered({ step: 0, dueAt: null })).toBe(false);
    expect(isMastered({ step: 3, dueAt: null })).toBe(true);
  });
});

describe('review plan (curseurs de fin de lecture)', () => {
  const tight = { intervalScale: 0.5, masteryStep: MAX_STEP };
  const loose = { intervalScale: 2, masteryStep: MAX_STEP };

  it('defaults to the plain intervals until one year', () => {
    expect(DEFAULT_PLAN).toEqual({ intervalScale: 1, masteryStep: MAX_STEP });
    expect(plannedIntervals(DEFAULT_PLAN)).toEqual([1, 7, 30, 90, 180, 365]);
  });

  it('scales the intervals in whole days, never under one day', () => {
    expect(plannedIntervals(tight)).toEqual([1, 4, 15, 45, 90, 183]);
    expect(plannedIntervals(loose)).toEqual([2, 14, 60, 180, 360, 730]);
    expect(intervalForStep(1, 0.5)).toBe(1);
  });

  it('applies the scale after a first reading and after an answer', () => {
    expect(afterFirstReading(NOW, loose)).toEqual({ step: 1, dueAt: addDays(NOW, 2) });
    expect(applyReview(scheduleAt(1), 'known', NOW, loose).dueAt).toEqual(addDays(NOW, 14));
    expect(applyReview(scheduleAt(4), 'unknown', NOW, tight).dueAt).toEqual(addDays(NOW, 1));
  });

  it('masters a question earlier when the recurrence stops at one month', () => {
    const oneMonth = { intervalScale: 1, masteryStep: 3 };

    expect(plannedIntervals(oneMonth)).toEqual([1, 7, 30]);
    expect(applyReview(scheduleAt(2), 'known', NOW, oneMonth)).toMatchObject({ step: 3, dueAt: addDays(NOW, 30) });
    expect(applyReview(scheduleAt(3), 'known', NOW, oneMonth)).toMatchObject({ step: 3, dueAt: null });
  });

  it('keeps asking once a year when the recurrence is "always"', () => {
    const always = { intervalScale: 1, masteryStep: null };

    expect(plannedIntervals(always)).toEqual([1, 7, 30, 90, 180, 365]);
    expect(applyReview(scheduleAt(MAX_STEP), 'known', NOW, always)).toMatchObject({
      step: MAX_STEP,
      dueAt: addDays(NOW, 365),
    });
  });

  it('rejects a plan that makes no sense', () => {
    expect(() => plannedIntervals({ intervalScale: 0, masteryStep: 6 })).toThrow(RangeError);
    expect(() => plannedIntervals({ intervalScale: 1, masteryStep: 7 })).toThrow(RangeError);
  });
});
