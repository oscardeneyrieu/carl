import {
  formatReminderTime,
  isReminderTime,
  parseReminderTime,
  planReminders,
  reminderBody,
  reminderTimeToDate,
  REMINDER_DAYS,
} from '@/lib/reminders';

const NOW = new Date(2026, 11, 9, 7, 0);

describe('parseReminderTime', () => {
  it('reads HH:MM', () => {
    expect(parseReminderTime('08:05')).toEqual({ hours: 8, minutes: 5 });
    expect(parseReminderTime('23:59')).toEqual({ hours: 23, minutes: 59 });
  });

  it('rejects anything else', () => {
    expect(() => parseReminderTime('8h')).toThrow(RangeError);
    expect(() => parseReminderTime('24:00')).toThrow(RangeError);
  });
});

describe('reminderBody', () => {
  it('counts the questions', () => {
    expect(reminderBody(1)).toBe('1 question à réviser aujourd’hui');
    expect(reminderBody(12)).toBe('12 questions à réviser aujourd’hui');
  });
});

describe('planReminders', () => {
  it('plans one reminder a day at the chosen time, only when something is due', () => {
    const counts = new Map([
      [new Date(2026, 11, 9, 8, 0).getTime(), 3],
      [new Date(2026, 11, 11, 8, 0).getTime(), 5],
    ]);

    const plan = planReminders(NOW, '08:00', (date) => counts.get(date.getTime()) ?? 0);

    expect(plan).toEqual([
      { date: new Date(2026, 11, 9, 8, 0), count: 3 },
      { date: new Date(2026, 11, 11, 8, 0), count: 5 },
    ]);
  });

  it('skips today once the reminder time has passed and looks a week ahead', () => {
    const asked: Date[] = [];

    planReminders(new Date(2026, 11, 9, 9, 0), '08:00', (date) => {
      asked.push(date);
      return 1;
    });

    expect(asked).toHaveLength(REMINDER_DAYS - 1);
    expect(asked[0]).toEqual(new Date(2026, 11, 10, 8, 0));
    expect(asked.at(-1)).toEqual(new Date(2026, 11, 15, 8, 0));
  });
});

describe('reminder time and dates', () => {
  it('converts both ways', () => {
    const date = reminderTimeToDate('07:05', NOW);

    expect(date).toEqual(new Date(2026, 11, 9, 7, 5));
    expect(formatReminderTime(date)).toBe('07:05');
    expect(formatReminderTime(new Date(2026, 0, 1, 23, 9))).toBe('23:09');
  });

  it('checks the format without throwing', () => {
    expect(isReminderTime('19:30')).toBe(true);
    expect(isReminderTime('7:30')).toBe(false);
  });
});
