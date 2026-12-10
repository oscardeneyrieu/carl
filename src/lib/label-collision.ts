/**
 * Étiquettes posées sur un plan zoomable : leur taille est fixe à l'écran, alors que la distance
 * entre leurs points d'ancrage grandit avec le zoom. Deux étiquettes trop proches se chevauchent
 * en vue d'ensemble puis se séparent en zoomant. On calcule, pour chacune, l'échelle à partir de
 * laquelle elle peut s'afficher sans recouvrir une étiquette plus importante.
 */
export interface LabelBox {
  id: number;
  /** Point d'ancrage, centre de l'étiquette, en coordonnées du plan (avant zoom). */
  x: number;
  y: number;
  /** Taille à l'écran (pt), indépendante du zoom. */
  width: number;
  height: number;
  /** La plus importante s'affiche toujours ; à égalité, la plus ancienne (id le plus petit). */
  priority: number;
}

/** Espace minimal laissé entre deux étiquettes (pt). */
export const LABEL_GAP = 6;
/** Échelle « jamais » : deux étiquettes au même point ne se séparent pas en zoomant. */
export const NEVER_SCALE = Number.POSITIVE_INFINITY;

function byImportance(a: LabelBox, b: LabelBox): number {
  return b.priority - a.priority || a.id - b.id;
}

/**
 * Échelle à partir de laquelle deux étiquettes ne se recouvrent plus : il suffit qu'elles se
 * séparent sur l'un des deux axes.
 */
export function separationScale(a: LabelBox, b: LabelBox, gap = LABEL_GAP): number {
  const needX = (a.width + b.width) / 2 + gap;
  const needY = (a.height + b.height) / 2 + gap;
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const byX = dx > 0 ? needX / dx : NEVER_SCALE;
  const byY = dy > 0 ? needY / dy : NEVER_SCALE;
  return Math.min(byX, byY);
}

/**
 * Échelle d'apparition de chaque étiquette (par id) : 0 pour la plus importante, sinon l'échelle
 * où elle s'écarte de toutes les étiquettes plus importantes. Prudent : une étiquette cachée par
 * une autre, elle-même cachée, attend quand même que la première se soit écartée.
 */
export function revealScales(labels: readonly LabelBox[], gap = LABEL_GAP): Map<number, number> {
  const ordered = [...labels].sort(byImportance);
  const scales = new Map<number, number>();
  ordered.forEach((label, index) => {
    let reveal = 0;
    for (const before of ordered.slice(0, index)) {
      reveal = Math.max(reveal, separationScale(before, label, gap));
    }
    scales.set(label.id, reveal);
  });
  return scales;
}

/**
 * Bord gauche d'une étiquette centrée sur son point d'ancrage, ramenée dans l'écran si elle
 * déborde. Elle reste accrochée à son point : il est toujours sous l'étiquette.
 */
export function clampLabelLeft(anchorX: number, labelWidth: number, frameWidth: number, margin: number): number {
  'worklet';
  const centered = anchorX - labelWidth / 2;
  if (!(frameWidth > labelWidth + margin * 2)) return centered;
  const fitted = Math.min(Math.max(centered, margin), frameWidth - labelWidth - margin);
  return Math.min(Math.max(fitted, anchorX - labelWidth), anchorX);
}
