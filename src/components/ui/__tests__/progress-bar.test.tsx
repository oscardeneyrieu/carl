import { screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test-utils/render';

import { ProgressBar, clampProgress } from '../progress-bar';

describe('clampProgress', () => {
  test('borne les valeurs incohérentes', async () => {
    expect(clampProgress(15, 12)).toEqual({ done: 12, total: 12 });
    expect(clampProgress(-3, 12)).toEqual({ done: 0, total: 12 });
    expect(clampProgress(2, -1)).toEqual({ done: 0, total: 0 });
    expect(clampProgress(Number.NaN, Number.POSITIVE_INFINITY)).toEqual({ done: 0, total: 0 });
    expect(clampProgress(2.9, 5.5)).toEqual({ done: 2, total: 5 });
  });
});

describe('ProgressBar', () => {
  test('expose sa valeur au lecteur d’écran et l’affiche en chiffres', async () => {
    await renderWithTheme(<ProgressBar done={5} total={12} label="Questions révisées" />);

    const bar = screen.getByRole('progressbar', { name: 'Questions révisées' });

    expect(bar).toHaveAccessibilityValue({ min: 0, max: 12, now: 5, text: '5 sur 12' });
    expect(screen.getByText('5 / 12')).toBeOnTheScreen();
  });

  test('passe en barre continue au-delà de 24 éléments, sans compteur si demandé', async () => {
    await renderWithTheme(<ProgressBar done={38} total={120} label="Questions acquises" showCount={false} />, {
      preference: 'dark',
    });

    expect(screen.getByRole('progressbar', { name: 'Questions acquises' })).toHaveAccessibilityValue({ now: 38, max: 120 });
    expect(screen.queryByText('38 / 120')).toBeNull();
  });
});
