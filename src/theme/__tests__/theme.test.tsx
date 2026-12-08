import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { colors } from '../colors';
import { ThemeProvider, resolveScheme, useTheme } from '../theme-provider';
import { topicPatternFor, topicPatterns } from '../topics';

describe('resolveScheme', () => {
  test('suit le système quand la préférence est « system »', async () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
  });

  test('retombe sur le clair quand le système ne dit rien', async () => {
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('system', undefined)).toBe('light');
  });

  test('une préférence explicite l’emporte sur le système', async () => {
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
  });
});

describe('useTheme', () => {
  test('change de couleurs quand on choisit le mode sombre', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ThemeProvider initialPreference="light">{children}</ThemeProvider>
    );
    const { result } = await renderHook(() => useTheme(), { wrapper });
    expect(result.current.colors).toBe(colors.light);

    await act(() => result.current.setPreference('dark'));

    expect(result.current.scheme).toBe('dark');
    expect(result.current.colors).toBe(colors.dark);
  });

  test('refuse d’être utilisé hors du ThemeProvider', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useTheme())).rejects.toThrow('useTheme doit être appelé sous <ThemeProvider>.');
  });
});

describe('topicPatternFor', () => {
  test('donne un motif différent aux premiers sujets puis recommence la liste', async () => {
    expect(topicPatternFor(0)).toBe('solid');
    expect(topicPatternFor(1)).toBe('hatch');
    expect(topicPatternFor(topicPatterns.length)).toBe('solid');
  });

  test('résiste aux index invalides', async () => {
    expect(topicPatternFor(-1)).toBe('hatch');
    expect(topicPatternFor(Number.NaN)).toBe('solid');
    expect(topicPatternFor(2.7)).toBe('dots');
  });
});
