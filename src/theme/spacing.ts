/** Échelle d'espacement sur une grille de 4 pt. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

/** Mise en page commune. */
export const layout = {
  /** Marge latérale des écrans. */
  screenPadding: spacing.xl,
  /** Hauteur des boutons de réponse (zone fixe en bas). */
  answerButtonHeight: 64,
  /** Plus petite zone tactile acceptée (HIG 44 pt, Material 48 dp). */
  minTouchTarget: 48,
  /** Largeur maximale du texte de lecture (environ 65 caractères à 18 pt). */
  readingMaxWidth: 560,
} as const;
