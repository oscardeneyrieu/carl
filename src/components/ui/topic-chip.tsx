import { StyleSheet } from 'react-native';

import { borders, createThemedStyles, radius, spacing, useTheme, type TopicPattern } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';
import { PressableScale } from './pressable-scale';
import { TopicMark } from './topic-mark';

export interface TopicChipProps {
  name: string;
  pattern: TopicPattern;
  selected?: boolean;
  onPress?: () => void;
}

const CHIP_HEIGHT = 36;
const MARK_SIZE = 14;
/** Agrandit la zone tactile à 48 pt sans grossir la pastille. */
const HIT_SLOP = { top: 6, bottom: 6, left: 0, right: 0 };

const styles = StyleSheet.create({
  chip: {
    minHeight: CHIP_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: borders.rule,
  },
});

const useChipStyles = createThemedStyles((c) => ({
  idle: { backgroundColor: c.background, borderColor: c.text },
  selected: { backgroundColor: c.inverse, borderColor: c.inverse },
}));

/** Étiquette de sujet : motif + nom. Sélectionnée : aplat inversé ET coche (jamais la couleur seule). */
export function TopicChip({ name, pattern, selected = false, onPress }: TopicChipProps) {
  const { colors } = useTheme();
  const chipStyles = useChipStyles();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Sujet ${name}`}
      accessibilityState={{ selected, disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={HIT_SLOP}
      style={[styles.chip, selected ? chipStyles.selected : chipStyles.idle]}
    >
      <TopicMark pattern={pattern} size={MARK_SIZE} color={selected ? colors.onInverse : colors.text} />
      <AppText variant="label" tone={selected ? 'onInverse' : 'primary'}>
        {name}
      </AppText>
      {selected ? <Icon name="check" size={MARK_SIZE + 2} color={colors.onInverse} strokeWidth={2.4} /> : null}
    </PressableScale>
  );
}
