import { StyleSheet } from 'react-native';

import { colors, type ColorScheme, type SemanticColors } from './colors';
import { useTheme } from './theme-provider';

/** Forme acceptée par `StyleSheet.create` (le type nommé n'est plus exporté depuis RN 0.8x). */
type StyleDefinitions = Parameters<typeof StyleSheet.create>[0];

/**
 * Déclare des styles qui dépendent des couleurs du thème.
 * Les deux feuilles (clair et sombre) sont créées une seule fois, au niveau du module :
 * aucun objet de style n'est recréé à chaque rendu.
 *
 * const useStyles = createThemedStyles((c) => ({ root: { backgroundColor: c.background } }));
 * const styles = useStyles();
 */
export function createThemedStyles<T extends StyleDefinitions>(
  factory: (c: SemanticColors) => T,
): () => Readonly<T> {
  const sheets: Record<ColorScheme, Readonly<T>> = {
    light: StyleSheet.create(factory(colors.light)),
    dark: StyleSheet.create(factory(colors.dark)),
  };
  return function useThemedStyles(): Readonly<T> {
    const { scheme } = useTheme();
    return sheets[scheme];
  };
}
