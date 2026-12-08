export const DAY_MS = 24 * 60 * 60 * 1000;

/** Date décalée d'un nombre de jours (sans muter l'originale). */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}
