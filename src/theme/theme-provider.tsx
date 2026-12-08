import { createContext, use, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme, type ColorSchemeName } from 'react-native';

import { colors, type ColorScheme, type SemanticColors } from './colors';

/** Choix de l'utilisateur dans les Réglages. */
export type ThemePreference = 'system' | 'light' | 'dark';

export interface ThemeValue {
  /** Mode effectivement affiché. */
  scheme: ColorScheme;
  colors: SemanticColors;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
  /** Préférence de départ (lue plus tard dans les Réglages SQLite). */
  initialPreference?: ThemePreference;
}

/** Résout la préférence en mode affiché. Le système inconnu retombe sur le clair. */
export function resolveScheme(preference: ThemePreference, systemScheme: ColorSchemeName | null | undefined): ColorScheme {
  if (preference !== 'system') return preference;
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function ThemeProvider({ children, initialPreference = 'system' }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>(initialPreference);
  const scheme = resolveScheme(preference, systemScheme);

  const value = useMemo<ThemeValue>(
    () => ({ scheme, colors: colors[scheme], preference, setPreference }),
    [scheme, preference],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

/** Thème courant. À appeler sous `ThemeProvider`. */
export function useTheme(): ThemeValue {
  const value = use(ThemeContext);
  if (!value) {
    throw new Error('useTheme doit être appelé sous <ThemeProvider>.');
  }
  return value;
}
