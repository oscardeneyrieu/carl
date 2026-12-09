/**
 * Répétition espacée : module pur, sans base ni horloge (la date est passée en argument).
 * Remplaçable plus tard par un algorithme adaptatif (type FSRS) sans toucher aux écrans.
 */
import { addDays } from './time';

/** Intervalle avant la prochaine révision, pour les étapes 1 à 6. */
export const INTERVAL_DAYS = [1, 7, 30, 90, 180, 365] as const;
export const MAX_STEP = INTERVAL_DAYS.length;
/** Étape d'une question lue pour la première fois. */
export const FIRST_STEP = 1;

export type ReviewResult = 'known' | 'unknown';

export interface ReviewSchedule {
  step: number;
  /** `null` : plus de rappel (question acquise ou jamais lue). */
  dueAt: Date | null;
  lastReviewedAt: Date | null;
  lapses: number;
}

export function intervalForStep(step: number): number {
  if (!Number.isInteger(step) || step < FIRST_STEP || step > MAX_STEP) {
    throw new RangeError(`Étape de révision invalide : ${step}`);
  }
  return INTERVAL_DAYS[step - 1];
}

/** Première lecture d'une partie : étape 1, révision le lendemain. */
export function afterFirstReading(now: Date): Pick<ReviewSchedule, 'step' | 'dueAt'> {
  return { step: FIRST_STEP, dueAt: addDays(now, intervalForStep(FIRST_STEP)) };
}

/**
 * « Je savais » : étape suivante, à revoir après son intervalle ; réussie au palier
 * des 365 jours, la question est acquise. « Je ne savais pas » : retour à l'étape 1,
 * révision le lendemain, un oubli de plus.
 */
export function applyReview(
  schedule: Pick<ReviewSchedule, 'step' | 'lapses'>,
  result: ReviewResult,
  now: Date,
): ReviewSchedule {
  if (result === 'unknown') {
    return { ...afterFirstReading(now), lastReviewedAt: now, lapses: schedule.lapses + 1 };
  }
  if (schedule.step >= MAX_STEP) {
    return { step: MAX_STEP, dueAt: null, lastReviewedAt: now, lapses: schedule.lapses };
  }
  const step = Math.max(schedule.step + 1, FIRST_STEP);
  return { step, dueAt: addDays(now, intervalForStep(step)), lastReviewedAt: now, lapses: schedule.lapses };
}

/** Acquise : dernier palier réussi, plus aucun rappel. */
export function isMastered(schedule: Pick<ReviewSchedule, 'step' | 'dueAt'>): boolean {
  return schedule.step === MAX_STEP && schedule.dueAt === null;
}
