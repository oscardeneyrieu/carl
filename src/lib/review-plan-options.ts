import { MAX_STEP, plannedIntervals, type ReviewPlan } from './scheduler';

export interface StepOption<T> {
  value: T;
  /** Libellé court sous le cran du curseur. */
  label: string;
  /** Libellé lu et affiché au-dessus du curseur. */
  description: string;
}

/** Questions de ce document par séance ; `null` : toutes. */
export const SESSION_CAP_OPTIONS: readonly StepOption<number | null>[] = [
  { value: 3, label: '3', description: '3 questions par séance' },
  { value: 5, label: '5', description: '5 questions par séance' },
  { value: 10, label: '10', description: '10 questions par séance' },
  { value: 20, label: '20', description: '20 questions par séance' },
  { value: null, label: 'Toutes', description: 'Toutes les questions dues' },
];

export const FREQUENCY_OPTIONS: readonly StepOption<number>[] = [
  { value: 0.5, label: '×0,5', description: 'Très serrée' },
  { value: 0.75, label: '×0,75', description: 'Serrée' },
  { value: 1, label: '×1', description: 'Normale' },
  { value: 1.5, label: '×1,5', description: 'Espacée' },
  { value: 2, label: '×2', description: 'Très espacée' },
];

/** Dernier palier avant « acquise » ; `null` : chaque année, toujours. */
export const RECURRENCE_OPTIONS: readonly StepOption<number | null>[] = [
  { value: 3, label: '1 mois', description: 'Jusqu’à 1 mois' },
  { value: 4, label: '3 mois', description: 'Jusqu’à 3 mois' },
  { value: 5, label: '6 mois', description: 'Jusqu’à 6 mois' },
  { value: MAX_STEP, label: '1 an', description: 'Jusqu’à 1 an' },
  { value: null, label: 'Toujours', description: 'Toujours, une fois par an' },
];

const DAYS_PER_MONTH = 30;
const DAYS_PER_YEAR = 365;

/** « 7 j », « 3 mois », « 1 an », « 2 ans » : un intervalle lisible d'un coup d'œil. */
export function formatInterval(days: number): string {
  if (days < DAYS_PER_MONTH) return `${days} j`;
  if (days < DAYS_PER_YEAR - DAYS_PER_MONTH / 2) return `${Math.round(days / DAYS_PER_MONTH)} mois`;
  const years = Math.round(days / DAYS_PER_YEAR);
  return years === 1 ? '1 an' : `${years} ans`;
}

/** Délai avant le premier rappel, dit simplement. */
function firstDelay(days: number): string {
  if (days === 1) return 'demain';
  return `dans ${formatInterval(days)}`;
}

/**
 * Phrase qui suit les curseurs : « Si tu sais à chaque fois : demain, puis 7 j plus tard,
 * 30 j, 3 mois… puis la question est acquise. »
 */
export function describePlan(plan: ReviewPlan): string {
  const [first, ...rest] = plannedIntervals(plan);
  const next = rest.length > 0 ? `, puis ${rest.map(formatInterval).join(', ')} plus tard` : '';
  const end = plan.masteryStep === null ? ', puis une fois par an, toujours.' : ', puis la question est acquise.';
  return `Si tu sais à chaque fois : ${firstDelay(first)}${next}${end} Une question oubliée repart au début.`;
}

/** Index du cran correspondant à une valeur (le premier si elle n'existe pas). */
export function optionIndex<T>(options: readonly StepOption<T>[], value: T): number {
  return Math.max(
    options.findIndex((option) => option.value === value),
    0,
  );
}
