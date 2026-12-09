import { Easing } from 'react-native-reanimated';

/** Durées partagées (ms). Les transitions d'écran restent celles de la plateforme. */
export const durations = {
  /** Retour d'appui. */
  press: 120,
  /** Moitié du retournement de la fiche (300 ms au total). */
  flipHalf: 150,
  /** Fondu de remplacement quand « Réduire les animations » est actif. */
  fade: 150,
  /** Apparition du graphe et retour au cadrage. */
  graphReveal: 420,
  /** Trajet d'un influx le long d'un axone ou d'une dendrite. */
  synapsePulse: 2800,
} as const;

/** Échelle d'un élément pressé : assez marquée pour se voir sous le doigt. */
export const pressedScale = 0.95;

/** Courbes (jamais d'ease-in sur l'interface). */
/** Points de contrôle partagés par les transitions CSS et les withTiming. */
export const bezierPoints = {
  out: [0.23, 1, 0.32, 1],
  inOut: [0.77, 0, 0.175, 1],
} as const;

export const easings = {
  /** Sortie franche, pour ce qui apparaît ou répond à un appui. */
  out: Easing.bezier(...bezierPoints.out),
  /** Mouvement sur place, pour le retournement. */
  inOut: Easing.bezier(...bezierPoints.inOut),
} as const;
