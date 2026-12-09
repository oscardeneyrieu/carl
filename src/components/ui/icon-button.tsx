import { StyleSheet } from 'react-native';

import { layout } from '@/theme';

import { Icon, type IconName } from './icon';
import { PressableScale } from './pressable-scale';

export interface IconButtonProps {
  icon: IconName;
  /** Libellé lu par le lecteur d'écran : le bouton n'a pas de texte visible. */
  label: string;
  onPress: () => void;
}

const ICON_SIZE = 24;

const styles = StyleSheet.create({
  target: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/** Bouton d'en-tête sans texte (engrenage des Réglages), zone d'appui de 48 pt. */
export function IconButton({ icon, label, onPress }: IconButtonProps) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.target}>
      <Icon name={icon} size={ICON_SIZE} />
    </PressableScale>
  );
}
