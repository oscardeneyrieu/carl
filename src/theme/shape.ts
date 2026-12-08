/**
 * Formes de la direction « Relevé » : angles presque droits et traits nets
 * plutôt que des ombres. Aucune ombre dans le système.
 */
export const radius = {
  sm: 2,
  md: 4,
  lg: 8,
  full: 9999,
} as const;

export const borders = {
  /** Séparateurs fins. */
  hairline: 1,
  /** Trait signature de 2 pt : cartes, boutons à contour, barre d'onglets. */
  rule: 2,
} as const;
