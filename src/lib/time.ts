export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Même heure locale, `days` jours calendaires plus tard (sans muter l'originale) : un
 * changement d'heure ne décale pas l'échéance d'une heure.
 */
export function addDays(date: Date, days: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
}

/** Minuit (heure locale) du jour de `date`. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Nombre de jours calendaires de `from` à `to` (arrondi : les changements d'heure ne comptent pas). */
function calendarDaysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);
}

/** « aujourd’hui », « demain » ou « le jeudi 17 décembre » (avec l'année si elle change). */
export function formatReviewDay(date: Date, now: Date): string {
  const days = calendarDaysBetween(now, date);
  if (days <= 0) return 'aujourd’hui';
  if (days === 1) return 'demain';
  const sameYear = date.getFullYear() === now.getFullYear();
  const label = date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  return `le ${label}`;
}
