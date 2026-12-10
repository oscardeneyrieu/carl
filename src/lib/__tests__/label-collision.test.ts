import {
  clampLabelLeft,
  LABEL_GAP,
  NEVER_SCALE,
  revealScales,
  separationScale,
  type LabelBox,
} from '@/lib/label-collision';

const box = (id: number, x: number, y: number, priority = 1): LabelBox => ({
  id,
  x,
  y,
  width: 100,
  height: 36,
  priority,
});

describe('separationScale', () => {
  it('separates side by side labels once their centres are a label width apart', () => {
    // 100 pt de large + l'écart, pour 50 unités d'écart sur le plan : séparées à partir de ×2,12.
    expect(separationScale(box(1, 0, 0), box(2, 50, 0))).toBeCloseTo((100 + LABEL_GAP) / 50);
  });

  it('uses whichever axis separates first', () => {
    const scale = separationScale(box(1, 0, 0), box(2, 10, 84));

    expect(scale).toBeCloseTo((36 + LABEL_GAP) / 84);
  });

  it('never separates two labels on the same point', () => {
    expect(separationScale(box(1, 5, 5), box(2, 5, 5))).toBe(NEVER_SCALE);
  });
});

describe('revealScales', () => {
  it('always shows the most important label', () => {
    const scales = revealScales([box(1, 0, 0, 1), box(2, 10, 0, 5)]);

    expect(scales.get(2)).toBe(0);
    expect(scales.get(1)).toBeGreaterThan(1);
  });

  it('shows far apart labels even when zoomed far out', () => {
    const scales = revealScales([box(1, 0, 0), box(2, 1000, 0), box(3, 0, 1000)]);

    // Vue d'ensemble typique : échelle 0,3 ; elles sont déjà toutes séparées.
    expect(Math.max(...scales.values())).toBeLessThan(0.3);
  });

  it('breaks ties by age: the older topic (smaller id) wins', () => {
    const scales = revealScales([box(7, 0, 0), box(3, 20, 0)]);

    expect(scales.get(3)).toBe(0);
    expect(scales.get(7)).toBeGreaterThan(0);
  });

  it('waits for every more important neighbour', () => {
    const scales = revealScales([box(1, 0, 0, 3), box(2, 100, 0, 2), box(3, 50, 0, 1)]);

    expect(scales.get(3)).toBeCloseTo(Math.max(separationScale(box(1, 0, 0), box(3, 50, 0)), 106 / 50));
  });
});

describe('clampLabelLeft', () => {
  it('centres the label on its anchor when it fits', () => {
    expect(clampLabelLeft(200, 100, 400, 8)).toBe(150);
  });

  it('pulls a label back inside the screen on either side', () => {
    expect(clampLabelLeft(30, 100, 400, 8)).toBe(8);
    expect(clampLabelLeft(380, 100, 400, 8)).toBe(292);
  });

  it('keeps the anchor under the label when the cluster leaves the screen', () => {
    expect(clampLabelLeft(-300, 100, 400, 8)).toBe(-300);
    expect(clampLabelLeft(700, 100, 400, 8)).toBe(600);
  });

  it('only centres when the screen size is unknown', () => {
    expect(clampLabelLeft(30, 100, 0, 8)).toBe(-20);
  });
});
