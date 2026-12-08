/**
 * Sans nouvelle couleur, les sujets se distinguent par un motif (et toujours leur nom).
 * L'ordre va du plus lisible au moins lisible ; au-delà, on recommence la liste.
 */
export const topicPatterns = ['solid', 'hatch', 'dots', 'crosshatch', 'stripes', 'grid', 'outline'] as const;

export type TopicPattern = (typeof topicPatterns)[number];

/** Motif d'un sujet à partir de sa position (stable : ordre de création). */
export function topicPatternFor(index: number): TopicPattern {
  const safeIndex = Number.isFinite(index) ? Math.abs(Math.trunc(index)) : 0;
  return topicPatterns[safeIndex % topicPatterns.length];
}
