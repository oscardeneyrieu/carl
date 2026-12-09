/**
 * Palette de Carl : brun, rose et cyan, plus deux couleurs vives (validées le 2026-12-09)
 * pour donner du relief : violet électrique et vert acide. Toujours en surface, texte brun.
 * Toutes les nuances ci-dessous sont des transparences de ces trois couleurs,
 * précalculées en hex opaque (utilisables telles quelles par Reanimated et Skia).
 */
export const palette = {
  brown: '#2C1511',
  pink: '#F3E5E2',
  cyan: '#5BC0D2',
  /** Violet électrique : onglet actif, encadrés de questions, progression. */
  violet: '#8C6CFF',
  /** Vert acide : compteurs « à réviser », rappels à régler, questions acquises. */
  acid: '#C6F432',

  /** Brun à 6 % sur rose : creux, barre d'onglets en mode clair. */
  brown6OnPink: '#E7D9D5',
  /** Brun à 18 % sur rose : traits fins en mode clair. */
  brown18OnPink: '#CFC0BC',
  /** Brun à 30 % sur rose : traits marqués en mode clair. */
  brown30OnPink: '#B7A7A3',
  /** Brun à 70 % sur rose : texte secondaire en mode clair (contraste 5,8:1). */
  brown70OnPink: '#685350',

  /** Rose à 6 % sur brun : relief en mode sombre. */
  pink6OnBrown: '#38211E',
  /** Rose à 12 % sur brun : relief marqué en mode sombre. */
  pink12OnBrown: '#442E2A',
  /** Rose à 18 % sur brun : traits fins en mode sombre. */
  pink18OnBrown: '#503A37',
  /** Rose à 30 % sur brun : traits marqués en mode sombre. */
  pink30OnBrown: '#685350',
  /** Rose à 70 % sur brun : texte secondaire en mode sombre (contraste 7,4:1). */
  pink70OnBrown: '#B7A7A3',
} as const;
