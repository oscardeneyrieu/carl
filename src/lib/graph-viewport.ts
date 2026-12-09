/**
 * Cadrage du graphe : point du graphe p → point de l'écran s × p + (x, y).
 * Fonctions pures, marquées worklet : les gestes les appellent sur le thread UI.
 */
import type { Bounds } from './graph-layout';

export interface Viewport {
  scale: number;
  x: number;
  y: number;
}

/** Zone visible du graphe dans l'écran (sous l'en-tête, au-dessus de la barre et du bouton). */
export interface Frame {
  width: number;
  height: number;
  top: number;
  bottom: number;
}

export const MIN_SCALE = 0.3;
export const MAX_SCALE = 3;
/** Au cadrage initial, on ne grossit pas un petit graphe au-delà de cette échelle. */
const FIT_MAX_SCALE = 1.2;

/** Échelle bornée ; `minScale` descend sous MIN_SCALE quand le cadrage initial l'exige. */
export function clampScale(scale: number, minScale: number = MIN_SCALE): number {
  'worklet';
  if (!Number.isFinite(scale)) return 1;
  return Math.min(MAX_SCALE, Math.max(minScale, scale));
}

/** Échelle et position qui font tenir tout le graphe dans la zone visible, centré. */
export function fitViewport(bounds: Bounds, frame: Frame): Viewport {
  'worklet';
  const visibleHeight = Math.max(1, frame.height - frame.top - frame.bottom);
  const graphWidth = Math.max(1, bounds.maxX - bounds.minX);
  const graphHeight = Math.max(1, bounds.maxY - bounds.minY);
  // Pas de plancher ici : un très grand réseau doit pouvoir tenir en entier à l'ouverture.
  const fit = Math.min(frame.width / graphWidth, visibleHeight / graphHeight, FIT_MAX_SCALE);
  const scale = Number.isFinite(fit) && fit > 0 ? fit : 1;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  return {
    scale,
    x: frame.width / 2 - centerX * scale,
    y: frame.top + visibleHeight / 2 - centerY * scale,
  };
}

/** Zoom de `factor` autour d'un point de l'écran, qui reste sous les doigts. */
export function zoomAround(
  viewport: Viewport,
  factor: number,
  focalX: number,
  focalY: number,
  minScale: number = MIN_SCALE,
): Viewport {
  'worklet';
  if (!Number.isFinite(factor) || factor <= 0 || !(viewport.scale > 0)) return viewport;
  const scale = clampScale(viewport.scale * factor, minScale);
  const ratio = scale / viewport.scale;
  return {
    scale,
    x: focalX - (focalX - viewport.x) * ratio,
    y: focalY - (focalY - viewport.y) * ratio,
  };
}
