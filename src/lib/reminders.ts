/** Rappels quotidiens : calcul pur (dates et textes), sans module de notifications. */

/** Nombre de jours programmés d'avance : les rappels arrivent même sans ouvrir l'app. */
export const REMINDER_DAYS = 7;

const REMINDER_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export interface ReminderTime {
  hours: number;
  minutes: number;
}

export interface PlannedReminder {
  date: Date;
  count: number;
}

/** Heure de rappel au format « HH:MM » (24 h). */
export function isReminderTime(value: string): boolean {
  return REMINDER_TIME.test(value);
}

export function parseReminderTime(value: string): ReminderTime {
  const match = REMINDER_TIME.exec(value);
  if (!match) throw new RangeError(`Heure de rappel invalide : ${value}`);
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

export function reminderBody(count: number): string {
  return count === 1 ? '1 question à réviser aujourd’hui' : `${count} questions à réviser aujourd’hui`;
}

/**
 * Un rappel par jour à l'heure choisie, sur les `REMINDER_DAYS` prochains jours, seulement
 * si au moins une question sera due à ce moment-là. L'heure du jour déjà passée est sautée.
 */
export function planReminders(now: Date, reminderTime: string, countDueBy: (date: Date) => number): PlannedReminder[] {
  const { hours, minutes } = parseReminderTime(reminderTime);
  const plan: PlannedReminder[] = [];
  for (let day = 0; day < REMINDER_DAYS; day += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hours, minutes);
    if (date.getTime() <= now.getTime()) continue;
    const count = countDueBy(date);
    if (count > 0) plan.push({ date, count });
  }
  return plan;
}

/** Date du jour de `base` à l'heure « HH:MM » (pour initialiser un sélecteur d'heure). */
export function reminderTimeToDate(value: string, base: Date): Date {
  const { hours, minutes } = parseReminderTime(value);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes);
}

/** « HH:MM » à partir de l'heure locale d'une date. */
export function formatReminderTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
