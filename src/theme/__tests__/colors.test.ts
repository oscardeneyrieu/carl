import { colors, type ColorScheme } from '../colors';
import { palette } from '../palette';

/** Rapport de contraste WCAG 2.x entre deux couleurs hex opaques. */
function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const [r, g, bl] = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const AA_TEXT = 4.5;
const AA_GRAPHIC = 3;
const schemes: ColorScheme[] = ['light', 'dark'];

describe('palette', () => {
  test('garde les trois couleurs de base et ajoute le violet et le vert acide', () => {
    expect(palette.brown).toBe('#2C1511');
    expect(palette.pink).toBe('#F3E5E2');
    expect(palette.cyan).toBe('#5BC0D2');
    expect(palette.violet).toBe('#8C6CFF');
    expect(palette.acid).toBe('#C6F432');
  });

  test.each(schemes)('chaque couleur sémantique du mode %s vient de la palette', (scheme) => {
    const allowed = new Set<string>(Object.values(palette));
    Object.values(colors[scheme]).forEach((value) => expect(allowed.has(value)).toBe(true));
  });
});

describe('contrastes AA', () => {
  test.each(schemes)('mode %s : textes lisibles sur le fond et le creux', (scheme) => {
    const c = colors[scheme];
    expect(contrastRatio(c.text, c.background)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(c.textSecondary, c.background)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(c.textSecondary, c.sunken)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(c.onAction, c.action)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(c.onInverse, c.inverse)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(c.onHighlight, c.highlight)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(c.onTabBar, c.tabBar)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  test('mode clair : la barre de menu brune tranche nettement sur le rose', () => {
    expect(contrastRatio(colors.light.tabBar, colors.light.background)).toBeGreaterThanOrEqual(AA_GRAPHIC);
  });

  test('mode sombre : la barre, un brun éclairci, reste distincte du fond (l’ombre fait le reste)', () => {
    expect(colors.dark.tabBar).not.toBe(colors.dark.background);
    expect(contrastRatio(colors.dark.tabBar, colors.dark.background)).toBeGreaterThan(1.1);
  });

  test.each(schemes)('mode %s : la pastille violette de l’onglet actif se voit sur la barre', (scheme) => {
    const c = colors[scheme];
    expect(contrastRatio(c.accent, c.tabBar)).toBeGreaterThanOrEqual(AA_GRAPHIC);
  });

  test.each(schemes)(
    'mode %s : une surface cyan se détache toujours du fond (par sa couleur ou son contour)',
    (scheme) => {
      const c = colors[scheme];
      const edge = Math.max(contrastRatio(c.action, c.background), contrastRatio(c.actionBorder, c.background));
      expect(edge).toBeGreaterThanOrEqual(AA_GRAPHIC);
    },
  );

  test.each([palette.cyan, palette.acid])(
    '%s ne passe pas en texte sur le rose : la règle doit rester une surface',
    (color) => {
      expect(contrastRatio(color, palette.pink)).toBeLessThan(AA_GRAPHIC);
    },
  );
});
