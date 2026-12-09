import { fireEvent, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { renderWithTheme } from '@/test-utils/render';
import { colors, fontFamilies } from '@/theme';

import { PressableScale } from '../pressable-scale';
import { ScreenHeader } from '../screen-header';

interface CapturedOptions {
  title?: string;
  headerShown?: boolean;
  headerTintColor?: string;
  headerTitleStyle?: { fontFamily?: string };
  headerRight?: () => ReactNode;
}

const mockScreenOptions: CapturedOptions[] = [];

jest.mock('expo-router', () => ({
  Stack: {
    Screen: ({ options }: { options: CapturedOptions }) => {
      mockScreenOptions.push(options);
      return null;
    },
  },
}));

describe('PressableScale', () => {
  test('relaie l’appui, l’enfoncement et le relâchement', async () => {
    const onPress = jest.fn();
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    await renderWithTheme(
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Ouvrir"
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
      >
        <Text>Ouvrir</Text>
      </PressableScale>,
    );
    const target = screen.getByRole('button', { name: 'Ouvrir' });

    await fireEvent(target, 'pressIn');
    await fireEvent(target, 'pressOut');
    await fireEvent.press(target);

    expect(onPressIn).toHaveBeenCalled();
    expect(onPressOut).toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('vibre à l’appui confirmé (pas au simple contact), sauf si on le coupe', async () => {
    jest.mocked(Haptics.selectionAsync).mockClear();
    await renderWithTheme(
      <>
        <PressableScale accessibilityRole="button" accessibilityLabel="Avec">
          <Text>Avec</Text>
        </PressableScale>
        <PressableScale accessibilityRole="button" accessibilityLabel="Sans" haptic={false}>
          <Text>Sans</Text>
        </PressableScale>
      </>,
    );

    await fireEvent(screen.getByRole('button', { name: 'Avec' }), 'pressIn');
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Sans' }));
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Avec' }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  test('fonctionne sans gestionnaires d’enfoncement', async () => {
    await renderWithTheme(
      <PressableScale accessibilityRole="button" accessibilityLabel="Fermer">
        <Text>Fermer</Text>
      </PressableScale>,
    );
    const target = screen.getByRole('button', { name: 'Fermer' });

    await fireEvent(target, 'pressIn');
    await fireEvent(target, 'pressOut');

    expect(target).toBeOnTheScreen();
  });
});

describe('ScreenHeader', () => {
  beforeEach(() => {
    mockScreenOptions.length = 0;
  });

  test('règle l’en-tête natif avec le titre, la police d’affichage et l’encre du thème', async () => {
    await renderWithTheme(<ScreenHeader title="Galerie" />, { preference: 'dark' });

    const options = mockScreenOptions.at(-1);
    expect(options?.title).toBe('Galerie');
    expect(options?.headerShown).toBe(true);
    expect(options?.headerTintColor).toBe(colors.dark.text);
    expect(options?.headerTitleStyle?.fontFamily).toBe(fontFamilies.display);
    expect(options?.headerRight).toBeUndefined();
  });

  test('peut masquer le titre et placer une action à droite', async () => {
    const gear = <Text>Réglages</Text>;
    await renderWithTheme(<ScreenHeader title="Accueil" hidden right={gear} />);

    const options = mockScreenOptions.at(-1);
    expect(options?.headerShown).toBe(false);
    expect(options?.headerRight?.()).toBe(gear);
  });
});
