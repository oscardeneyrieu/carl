/**
 * Répétition espacée : module pur, sans base ni horloge (la date est passée en argument).
 * Remplaçable plus tard par un algorithme adaptatif (type FSRS) sans toucher aux écrans.
 */
import { addDays } from './time';

/** Intervalle avant la prochaine révision, pour les étapes 1 à 6 (fréquence normale). */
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

/**
 * Réglage des rappels d'un document (curseurs de fin de lecture).
 * `intervalScale` resserre (< 1) ou espace (> 1) les intervalles ; `masteryStep` est le
 * dernier palier avant « acquise » (3 = un mois… 6 = un an), `null` = rappel chaque année, toujours.
 */
export interface ReviewPlan {
  intervalScale: number;
  masteryStep: number | null;
}

export const DEFAULT_PLAN: ReviewPlan = { intervalScale: 1, masteryStep: MAX_STEP };

function assertStep(step: number): void {
  if (!Number.isInteger(step) || step < FIRST_STEP || step > MAX_STEP) {
    throw new RangeError(`Étape de révision invalide : ${step}`);
  }
}

/** Au-delà, les dates sortiraient du calendrier (des millénaires) : refusé. */
const MAX_INTERVAL_SCALE = 10;

function assertPlan(plan: ReviewPlan): void {
  if (!Number.isFinite(plan.intervalScale) || plan.intervalScale <= 0 || plan.intervalScale > MAX_INTERVAL_SCALE) {
    throw new RangeError(`Fréquence de révision invalide : ${plan.intervalScale}`);
  }
  if (plan.masteryStep !== null) assertStep(plan.masteryStep);
}

/** Intervalle en jours entiers (au moins un) pour une étape, à la fréquence donnée. */
export function intervalForStep(step: number, intervalScale = 1): number {
  assertStep(step);
  return Math.max(1, Math.round(INTERVAL_DAYS[step - 1] * intervalScale));
}

/** Intervalles successifs d'une question toujours sue, jusqu'à ce qu'elle soit acquise. */
export function plannedIntervals(plan: ReviewPlan): number[] {
  assertPlan(plan);
  const lastStep = plan.masteryStep ?? MAX_STEP;
  return Array.from({ length: lastStep }, (_, index) => intervalForStep(index + FIRST_STEP, plan.intervalScale));
}

/** Première lecture (ou oubli) : étape 1, révision après le premier intervalle. */
export function afterFirstReading(now: Date, plan: ReviewPlan = DEFAULT_PLAN): Pick<ReviewSchedule, 'step' | 'dueAt'> {
  assertPlan(plan);
  return { step: FIRST_STEP, dueAt: addDays(now, intervalForStep(FIRST_STEP, plan.intervalScale)) };
}

/**
 * « Je savais » : étape suivante, à revoir après son intervalle ; réussie au dernier
 * palier du plan, la question est acquise (en mode « toujours », elle revient chaque
 * année). « Je ne savais pas » : retour à l'étape 1, un oubli de plus.
 */
export function applyReview(
  schedule: Pick<ReviewSchedule, 'step' | 'lapses'>,
  result: ReviewResult,
  now: Date,
  plan: ReviewPlan = DEFAULT_PLAN,
): ReviewSchedule {
  if (result === 'unknown') {
    return { ...afterFirstReading(now, plan), lastReviewedAt: now, lapses: schedule.lapses + 1 };
  }
  if (plan.masteryStep !== null && schedule.step >= plan.masteryStep) {
    assertPlan(plan);
    return { step: plan.masteryStep, dueAt: null, lastReviewedAt: now, lapses: schedule.lapses };
  }
  const step = Math.min(Math.max(schedule.step + 1, FIRST_STEP), MAX_STEP);
  return { step, dueAt: addDays(now, intervalForStep(step, plan.intervalScale)), lastReviewedAt: now, lapses: schedule.lapses };
}

/** Acquise : lue, et plus aucun rappel prévu. */
export function isMastered(schedule: Pick<ReviewSchedule, 'step' | 'dueAt'>): boolean {
  return schedule.step >= FIRST_STEP && schedule.dueAt === null;
}
