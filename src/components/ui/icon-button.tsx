import { StyleSheet, View } from 'react-native';

import { layout, useTheme } from '@/theme';

import { Icon, type IconName } from './icon';
import { PressableScale } from './pressable-scale';

export interface IconButtonProps {
  icon: IconName;
  /** Libellé lu par le lecteur d'écran : le bouton n'a pas de texte visible. */
  label: string;
  onPress: () => void;
  /** Bouton à deux états (verrou du graphe) : pastille violette quand il est actif. */
  active?: boolean;
}

const ICON_SIZE = 24;
const BADGE_SIZE = 40;

const styles = StyleSheet.create({
  target: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    borderRadius: BADGE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/** Bouton sans texte (recentrer, verrouiller), zone d'appui de 48 pt. */
export function IconButton({ icon, label, onPress, active }: IconButtonProps) {
  const { colors } = useTheme();
  const toggle = active !== undefined;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={toggle ? { selected: active } : undefined}
      onPress={onPress}
      style={styles.target}
    >
      <View style={[styles.badge, active ? { backgroundColor: colors.accent } : null]}>
        <Icon name={icon} size={ICON_SIZE} color={active ? colors.onAccent : undefined} />
      </View>
    </PressableScale>
  );
}
