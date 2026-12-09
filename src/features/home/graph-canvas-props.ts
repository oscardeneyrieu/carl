import type { SharedValue } from 'react-native-reanimated';

import type { GraphLayout } from '@/lib/graph-layout';

/** Cadrage du graphe, suivi en direct sur le thread UI. */
export interface ViewportValues {
  scale: SharedValue<number>;
  x: SharedValue<number>;
  y: SharedValue<number>;
}

export interface GraphCanvasProps {
  layout: GraphLayout;
  viewport: ViewportValues;
  /** Avancement des influx, de 0 à 1, en boucle. */
  pulse: SharedValue<number>;
  /** Opacité d'apparition du réseau. */
  opacity: SharedValue<number>;
  /** `false` quand « Réduire les animations » est actif : pas d'influx. */
  animate: boolean;
}
