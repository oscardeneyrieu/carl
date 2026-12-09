import { palette } from './palette';

export type ColorScheme = 'light' | 'dark';

/** Couleurs sémantiques : les écrans et composants n'utilisent que ces noms. */
export interface SemanticColors {
  /** Fond des écrans. */
  background: string;
  /** Zones en creux : barre d'onglets, piste de progression, ligne pressée. */
  sunken: string;
  /** Relief marqué : bouton secondaire en mode sombre. */
  raised: string;
  /** Traits fins (séparateurs, quadrillage). */
  line: string;
  /** Traits marqués (pointillés de la réponse, courbes secondaires). */
  lineStrong: string;
  /** Texte principal, traits de 2 pt, encre des motifs de sujet. */
  text: string;
  /** Texte secondaire (AA garanti sur `background` et `sunken`). */
  textSecondary: string;
  /** Surface d'action cyan : à réviser, « Je savais », section active. Jamais du texte. */
  action: string;
  /** Texte et icônes posés sur `action`. */
  onAction: string;
  /** Contour des surfaces cyan (nécessaire sur le rose : cyan/rose = 1,7:1). */
  actionBorder: string;
  /** Surface violette : onglet actif, encadrés de questions, progression. Jamais du texte sur le rose. */
  accent: string;
  /** Texte et icônes posés sur `accent`. */
  onAccent: string;
  /** Surface vert acide : compteurs, pastilles « à régler », réussite. Jamais du texte. */
  highlight: string;
  /** Texte posé sur `highlight`. */
  onHighlight: string;
  /** Barre de menu flottante : se détache du fond dans les deux modes. */
  tabBar: string;
  /** Icônes et libellés inactifs de la barre de menu. */
  onTabBar: string;
  /** Surface inversée : bouton principal, chip sélectionné. */
  inverse: string;
  /** Texte posé sur `inverse`. */
  onInverse: string;
}

export const colors: Readonly<Record<ColorScheme, Readonly<SemanticColors>>> = {
  light: {
    background: palette.pink,
    sunken: palette.brown6OnPink,
    raised: palette.brown6OnPink,
    line: palette.brown18OnPink,
    lineStrong: palette.brown30OnPink,
    text: palette.brown,
    textSecondary: palette.brown70OnPink,
    action: palette.cyan,
    onAction: palette.brown,
    actionBorder: palette.brown,
    accent: palette.violet,
    onAccent: palette.brown,
    highlight: palette.acid,
    onHighlight: palette.brown,
    tabBar: palette.brown,
    onTabBar: palette.pink,
    inverse: palette.brown,
    onInverse: palette.pink,
  },
  dark: {
    background: palette.brown,
    sunken: palette.pink6OnBrown,
    raised: palette.pink12OnBrown,
    line: palette.pink18OnBrown,
    lineStrong: palette.pink30OnBrown,
    text: palette.pink,
    textSecondary: palette.pink70OnBrown,
    action: palette.cyan,
    onAction: palette.brown,
    actionBorder: palette.cyan,
    accent: palette.violet,
    onAccent: palette.brown,
    highlight: palette.acid,
    onHighlight: palette.brown,
    tabBar: palette.pink12OnBrown,
    onTabBar: palette.pink,
    inverse: palette.pink,
    onInverse: palette.brown,
  },
};
