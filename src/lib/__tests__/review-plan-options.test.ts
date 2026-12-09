import {
  describePlan,
  FREQUENCY_OPTIONS,
  formatInterval,
  optionIndex,
  RECURRENCE_OPTIONS,
  SESSION_CAP_OPTIONS,
} from '@/lib/review-plan-options';
import { DEFAULT_PLAN } from '@/lib/scheduler';

describe('formatInterval', () => {
  it.each([
    [1, '1 j'],
    [7, '7 j'],
    [29, '29 j'],
    [30, '1 mois'],
    [45, '2 mois'],
    [90, '3 mois'],
    [183, '6 mois'],
    [360, '1 an'],
    [365, '1 an'],
    [730, '2 ans'],
  ])('%i days reads %s', (days, label) => {
    expect(formatInterval(days)).toBe(label);
  });
});

describe('describePlan', () => {
  it('describes the default plan, up to one year', () => {
    expect(describePlan(DEFAULT_PLAN)).toBe(
      'Si tu sais à chaque fois : demain, puis 7 j, 1 mois, 3 mois, 6 mois, 1 an plus tard, puis la question est acquise. Une question oubliée repart au début.',
    );
  });

  it('follows the frequency and the recurrence', () => {
    expect(describePlan({ intervalScale: 2, masteryStep: 3 })).toBe(
      'Si tu sais à chaque fois : dans 2 j, puis 14 j, 2 mois plus tard, puis la question est acquise. Une question oubliée repart au début.',
    );
    expect(describePlan({ intervalScale: 1, masteryStep: null })).toMatch(
      /1 an plus tard, puis une fois par an, toujours\./,
    );
  });

  it('handles a single step', () => {
    expect(describePlan({ intervalScale: 1, masteryStep: 1 })).toMatch(
      /^Si tu sais à chaque fois : demain, puis la question/,
    );
  });
});

describe('options', () => {
  it('offers five stops per slider with the approved defaults', () => {
    expect(SESSION_CAP_OPTIONS.map((option) => option.value)).toEqual([3, 5, 10, 20, null]);
    expect(FREQUENCY_OPTIONS.map((option) => option.value)).toEqual([0.5, 0.75, 1, 1.5, 2]);
    expect(RECURRENCE_OPTIONS.map((option) => option.value)).toEqual([3, 4, 5, 6, null]);
    expect(optionIndex(SESSION_CAP_OPTIONS, null)).toBe(4);
    expect(optionIndex(FREQUENCY_OPTIONS, 1)).toBe(2);
    expect(optionIndex(RECURRENCE_OPTIONS, 6)).toBe(3);
    expect(optionIndex(FREQUENCY_OPTIONS, 7)).toBe(0);
  });
});
