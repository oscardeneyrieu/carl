import { clampScale, fitViewport, MAX_SCALE, MIN_SCALE, zoomAround } from '@/lib/graph-viewport';

const FRAME = { width: 400, height: 800, top: 100, bottom: 100 };

describe('clampScale', () => {
  it('keeps the scale within bounds', () => {
    expect(clampScale(0.01)).toBe(MIN_SCALE);
    expect(clampScale(1)).toBe(1);
    expect(clampScale(99)).toBe(MAX_SCALE);
  });
});

describe('fitViewport', () => {
  it('fits a wide graph to the frame width and centers it in the visible area', () => {
    const viewport = fitViewport({ minX: -400, minY: -100, maxX: 400, maxY: 100 }, FRAME);

    expect(viewport.scale).toBe(0.5);
    // Le centre du graphe (0, 0) tombe au centre de la zone visible (200, 400).
    expect(viewport.x).toBe(200);
    expect(viewport.y).toBe(400);
  });

  it('fits a tall graph to the visible height', () => {
    const viewport = fitViewport({ minX: 0, minY: 0, maxX: 100, maxY: 1200 }, FRAME);

    expect(viewport.scale).toBe(0.5);
    expect(viewport.y + 600 * viewport.scale).toBe(400);
  });

  it('does not blow up a tiny graph', () => {
    expect(fitViewport({ minX: 0, minY: 0, maxX: 10, maxY: 10 }, FRAME).scale).toBe(1.2);
  });

  it('survives an empty graph', () => {
    const viewport = fitViewport({ minX: 0, minY: 0, maxX: 0, maxY: 0 }, FRAME);

    expect(Number.isFinite(viewport.x)).toBe(true);
    expect(viewport.scale).toBeLessThanOrEqual(MAX_SCALE);
  });
});

describe('zoomAround', () => {
  it('keeps the focal point under the fingers', () => {
    const before = { scale: 1, x: 10, y: 20 };
    const after = zoomAround(before, 2, 110, 220);
    // Le point du graphe sous les doigts : (100, 200).
    expect(after.scale).toBe(2);
    expect(after.x + 100 * after.scale).toBe(110);
    expect(after.y + 200 * after.scale).toBe(220);
  });

  it('stops at the scale limits', () => {
    const after = zoomAround({ scale: 2.5, x: 0, y: 0 }, 4, 0, 0);

    expect(after.scale).toBe(MAX_SCALE);
  });
});

describe('viewport guards', () => {
  it('ignores a factor or a scale that is not a usable number', () => {
    const viewport = { scale: 1, x: 10, y: 20 };

    expect(zoomAround(viewport, Number.NaN, 0, 0)).toBe(viewport);
    expect(zoomAround(viewport, 0, 0, 0)).toBe(viewport);
    expect(zoomAround({ scale: 0, x: 0, y: 0 }, 2, 0, 0)).toEqual({ scale: 0, x: 0, y: 0 });
    expect(clampScale(Number.NaN)).toBe(1);
  });

  it('fits a very large network entirely, below the usual minimum zoom', () => {
    const viewport = fitViewport({ minX: -2000, minY: -3000, maxX: 2000, maxY: 3000 }, FRAME);

    expect(viewport.scale).toBeLessThan(MIN_SCALE);
    expect(viewport.scale * 6000).toBeLessThanOrEqual(FRAME.height - FRAME.top - FRAME.bottom);
    // Les gestes peuvent alors descendre jusqu'à cette échelle.
    expect(zoomAround({ scale: MIN_SCALE, x: 0, y: 0 }, 0.1, 0, 0, viewport.scale).scale).toBe(viewport.scale);
  });
});
