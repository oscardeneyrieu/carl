import type { Granularity } from '@/db/schema';

export interface GranularityOption {
  value: Granularity;
  label: string;
  description: string;
}

/** Les 3 crans de granularité, avec leur phrase d'explication (Réglages et import). */
export const GRANULARITY_OPTIONS: readonly GranularityOption[] = [
  { value: 1, label: 'Essentiel', description: '2 questions par partie, seulement les idées centrales.' },
  { value: 2, label: 'Standard', description: '3 à 4 questions par partie : idées centrales et mécanismes importants.' },
  { value: 3, label: 'Expert', description: '5 à 7 questions par partie, y compris chiffres clés, définitions et nuances.' },
];
