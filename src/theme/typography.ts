import type { TextStyle } from 'react-native';

/**
 * Noms des fichiers de police chargés par `useFonts` dans app/_layout.tsx.
 * Une famille par graisse : on règle la graisse par `fontFamily`, jamais par `fontWeight`
 * (sinon iOS synthétise la graisse ou retombe sur la police système).
 */
export const fontFamilies = {
  reading: 'Literata_400Regular',
  readingStrong: 'Literata_600SemiBold',
  ui: 'AtkinsonHyperlegibleNext_400Regular',
  uiStrong: 'AtkinsonHyperlegibleNext_600SemiBold',
  uiBold: 'AtkinsonHyperlegibleNext_700Bold',
  display: 'BigShouldersDisplay_800ExtraBold',
  displayMedium: 'BigShouldersDisplay_700Bold',
} as const;

/**
 * Rampe typographique. Les couleurs sont appliquées par `AppText`
 * (elles dépendent du thème), jamais ici.
 */
export const typeScale = {
  /** Marque et grands compteurs (Big Shoulders, étroite et grasse). */
  display: { fontFamily: fontFamilies.display, fontSize: 40, lineHeight: 42 },
  /** Titres de section dans le contenu. */
  title: { fontFamily: fontFamilies.display, fontSize: 28, lineHeight: 32 },
  /** Compteurs « 5 / 12 ». */
  counter: { fontFamily: fontFamilies.display, fontSize: 26, lineHeight: 30, fontVariant: ['tabular-nums'] },
  /** Intitulés forts de l'interface. */
  headline: { fontFamily: fontFamilies.uiStrong, fontSize: 17, lineHeight: 22 },
  /** Texte courant de l'interface. */
  body: { fontFamily: fontFamilies.ui, fontSize: 17, lineHeight: 24 },
  /** Texte secondaire. */
  subhead: { fontFamily: fontFamilies.ui, fontSize: 15, lineHeight: 20 },
  /** Légendes et métadonnées. */
  caption: { fontFamily: fontFamilies.ui, fontSize: 13, lineHeight: 17 },
  /** Libellés de boutons et onglets. */
  label: { fontFamily: fontFamilies.uiBold, fontSize: 16, lineHeight: 20 },
  /** Question sur la fiche (Literata). */
  question: { fontFamily: fontFamilies.readingStrong, fontSize: 23, lineHeight: 30 },
  /** Réponse sur la fiche. */
  answer: { fontFamily: fontFamilies.reading, fontSize: 18, lineHeight: 28 },
  /** Titre d'une partie en lecture. */
  readingTitle: { fontFamily: fontFamilies.readingStrong, fontSize: 24, lineHeight: 30 },
  /** Intertitre dans le texte d'une partie (titre Markdown). */
  readingHeading: { fontFamily: fontFamilies.readingStrong, fontSize: 21, lineHeight: 27 },
  /** Texte de lecture : 18 pt, interligne 1,6. */
  reading: { fontFamily: fontFamilies.reading, fontSize: 18, lineHeight: 29 },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof typeScale;
