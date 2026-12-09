import { StyleSheet } from 'react-native';

import { AppText, Icon, PressableScale } from '@/components/ui';
import { borders, createThemedStyles, layout, radius, spacing, useTheme } from '@/theme';

const ICON_SIZE = 18;
/** La pastille fait 40 pt de haut : la zone tactile s'étend à 48 pt. */
const HIT_SLOP = { top: spacing.xs, bottom: spacing.xs, left: spacing.xs, right: spacing.xs };

const styles = StyleSheet.create({
  badge: {
    minHeight: layout.minTouchTarget - spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: borders.rule,
  },
});

const useBadgeStyles = createThemedStyles((c) => ({
  badge: { backgroundColor: c.highlight, borderColor: c.onHighlight },
  text: { color: c.onHighlight },
}));

export interface DueBadgeProps {
  count: number;
  onPress: () => void;
}

export function dueLabel(count: number): string {
  return `${count} à réviser`;
}

/** Pastille vert acide « N à réviser » : ce qui attend. Elle mène à la révision du jour. */
export function DueBadge({ count, onPress }: DueBadgeProps) {
  const { colors } = useTheme();
  const badgeStyles = useBadgeStyles();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={dueLabel(count)}
      accessibilityHint="Ouvre la révision du jour."
      onPress={onPress}
      hitSlop={HIT_SLOP}
      style={[styles.badge, badgeStyles.badge]}
    >
      <Icon name="review" size={ICON_SIZE} color={colors.onHighlight} />
      <AppText variant="label" style={badgeStyles.text}>
        {dueLabel(count)}
      </AppText>
    </PressableScale>
  );
}
