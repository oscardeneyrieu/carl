import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { HomeScreen } from '@/features/home/home-screen';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';

/** L'en-tête natif est simulé en rendant son action de droite dans l'écran. */
jest.mock('expo-router', () => ({
  ...jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock,
  Stack: {
    Screen: ({ options }: { options: { headerRight?: () => ReactNode } }) => options.headerRight?.() ?? null,
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('HomeScreen', () => {
  it('points to Apprendre and to the gallery', async () => {
    await renderWithTheme(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ouvrir Apprendre' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Galerie des composants' }));

    expect(mockRouter.navigate).toHaveBeenCalledWith('/learn');
    expect(mockRouter.push).toHaveBeenCalledWith('/gallery');
  });

  it('opens Réglages from the gear in the header', async () => {
    await renderWithTheme(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Réglages' }));

    expect(mockRouter.push).toHaveBeenCalledWith('/settings');
  });
});
