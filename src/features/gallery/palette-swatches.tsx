import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { borders, createThemedStyles, palette, spacing, useTheme, type SemanticColors } from '@/theme';

const SWATCH_SIZE = 40;

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  swatch: { width: SWATCH_SIZE, height: SWATCH_SIZE, borderWidth: borders.hairline },
  texts: { flex: 1 },
});

const useSwatchStyles = createThemedStyles((c) => ({
  swatch: { borderColor: c.lineStrong },
}));

const sourceColors = [
  { name: 'Brun', value: palette.brown },
  { name: 'Rose', value: palette.pink },
  { name: 'Cyan', value: palette.cyan },
];

const semanticNames: { key: keyof SemanticColors; label: string }[] = [
  { key: 'background', label: 'Fond' },
  { key: 'sunken', label: 'Creux' },
  { key: 'line', label: 'Trait fin' },
  { key: 'text', label: 'Texte' },
  { key: 'textSecondary', label: 'Texte secondaire' },
  { key: 'action', label: 'Action (surface, jamais texte)' },
];

function Swatch({ color, title, caption }: { color: string; title: string; caption: string }) {
  const swatchStyles = useSwatchStyles();
  return (
    <View style={styles.row} accessible accessibilityLabel={`${title}, ${caption}`}>
      <View style={[styles.swatch, swatchStyles.swatch, { backgroundColor: color }]} />
      <View style={styles.texts}>
        <AppText variant="headline">{title}</AppText>
        <AppText variant="caption" tone="secondary" selectable>
          {caption}
        </AppText>
      </View>
    </View>
  );
}

/** Les trois couleurs sources, puis les rôles sémantiques du mode affiché. */
export function PaletteSwatches() {
  const { colors, scheme } = useTheme();
  return (
    <View style={styles.list}>
      {sourceColors.map((source) => (
        <Swatch key={source.name} color={source.value} title={source.name} caption={source.value} />
      ))}
      <AppText variant="subhead" tone="secondary">
        Rôles en mode {scheme === 'dark' ? 'sombre' : 'clair'}
      </AppText>
      {semanticNames.map(({ key, label }) => (
        <Swatch key={key} color={colors[key]} title={label} caption={colors[key]} />
      ))}
    </View>
  );
}
