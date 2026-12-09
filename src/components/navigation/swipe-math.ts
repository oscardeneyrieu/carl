/** Au-delà des bords, la page résiste (effet élastique). */
export const EDGE_RESISTANCE = 0.25;
/** Part de la vitesse ajoutée à la position pour décider de la page d'arrivée. */
export const VELOCITY_PROJECTION = 0.18;

export function clampPage(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

/** Position suivie au doigt, avec résistance avant la première et après la dernière page. */
export function resistPosition(value: number, last: number): number {
  'worklet';
  if (value < 0) return value * EDGE_RESISTANCE;
  if (value > last) return last + (value - last) * EDGE_RESISTANCE;
  return value;
}

/**
 * Page d'arrivée d'un glissement : la position projetée par la vitesse, arrondie,
 * à une page au plus de la page de départ et dans les bornes.
 */
export function targetPage(start: number, position: number, velocityX: number, width: number, last: number): number {
  'worklet';
  const from = clampPage(Math.round(start), 0, last);
  if (!(width > 0)) return from;
  const projected = position - (velocityX / width) * VELOCITY_PROJECTION;
  return clampPage(clampPage(Math.round(projected), from - 1, from + 1), 0, last);
}

/** Le glissement entre sections est permis, sauf si la section active l'a coupé. */
export function canSwipeFrom(options: { swipeEnabled?: boolean } | undefined): boolean {
  return options?.swipeEnabled !== false;
}
