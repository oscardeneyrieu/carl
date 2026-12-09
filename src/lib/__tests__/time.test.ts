import { addDays, DAY_MS, formatReviewDay, startOfDay } from '@/lib/time';

const NOW = new Date(2026, 11, 9, 8, 30);

describe('startOfDay', () => {
  it('keeps the local date at midnight, without mutating', () => {
    const date = new Date(2026, 11, 9, 23, 59);

    expect(startOfDay(date)).toEqual(new Date(2026, 11, 9));
    expect(date.getHours()).toBe(23);
  });
});

describe('addDays', () => {
  it('moves by whole days', () => {
    expect(addDays(NOW, 2).getTime() - NOW.getTime()).toBe(2 * DAY_MS);
  });

  it('keeps the local time of day across a daylight-saving change, without mutating', () => {
    const beforeSpringForward = new Date(2026, 2, 28, 9, 30);
    const beforeFallBack = new Date(2026, 9, 24, 9, 30);

    for (const date of [beforeSpringForward, beforeFallBack]) {
      const next = addDays(date, 1);
      expect([next.getDate(), next.getHours(), next.getMinutes()]).toEqual([date.getDate() + 1, 9, 30]);
    }
    expect(addDays(new Date(2026, 11, 31, 9, 30), 365)).toEqual(new Date(2027, 11, 31, 9, 30));
    expect(beforeSpringForward.getDate()).toBe(28);
  });
});

describe('formatReviewDay', () => {
  it.each([
    [new Date(2026, 11, 9, 7), 'aujourd’hui'],
    [new Date(2026, 11, 9, 22), 'aujourd’hui'],
    [new Date(2026, 11, 10, 6), 'demain'],
    [new Date(2026, 11, 17, 8), 'le jeudi 17 décembre'],
    [new Date(2027, 2, 9, 8), 'le mardi 9 mars 2027'],
  ])('%s → %s', (date, expected) => {
    expect(formatReviewDay(date, NOW)).toBe(expected);
  });
});
