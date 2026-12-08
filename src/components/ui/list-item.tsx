import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { borders, createThemedStyles, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  /** Élément de tête : pastille de sujet, icône… */
  leading?: ReactNode;
  /** Valeur à droite, ex. un nombre de questions. */
  value?: string;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityHint?: string;
}

/** Plus haut que la cible tactile minimale (48) pour loger titre + sous-titre. */
const ROW_MIN_HEIGHT = 60;
const CHEVRON_SIZE = 20;
const LONG_PRESS_ACTIONS = [{ name: 'longpress', label: 'Plus d’actions' }];

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  texts: { flex: 1, gap: 2 },
  value: { fontVariant: ['tabular-nums'] },
  section: { borderWidth: borders.rule },
  separator: { height: borders.hairline, marginLeft: spacing.lg },
});

const useItemStyles = createThemedStyles((c) => ({
  pressed: { backgroundColor: c.sunken },
  section: { borderColor: c.text, backgroundColor: c.background },
  separator: { backgroundColor: c.line },
}));

/** Ligne de liste : surbrillance du fond à l'appui (pas de rétrécissement sur une ligne pleine largeur). */
export function ListItem({ title, subtitle, leading, value, onPress, onLongPress, accessibilityHint }: ListItemProps) {
  const { colors } = useTheme();
  const itemStyles = useItemStyles();
  const label = [title, subtitle, value].filter(Boolean).join(', ');
  const content = (
    <>
      {leading}
      <View style={styles.texts}>
        <AppText variant="body">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" tone="secondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="subhead" tone="secondary" style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {onPress ? <Icon name="chevronRight" size={CHEVRON_SIZE} color={colors.textSecondary} /> : null}
    </>
  );

  // Ligne d'information seule : un bloc lu d'un trait, pas un bouton annoncé « désactivé ».
  if (!onPress && !onLongPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={label}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityActions={onLongPress ? LONG_PRESS_ACTIONS : undefined}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onLongPress?.();
      }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && itemStyles.pressed]}
    >
      {content}
    </Pressable>
  );
}

export interface ListSectionProps {
  children: ReactNode;
}

/** Groupe de lignes cerné d'un trait de 2 pt, séparées par des traits fins. */
export function ListSection({ children }: ListSectionProps) {
  const itemStyles = useItemStyles();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.section, itemStyles.section]}>
      {items.map((child, index) => (
        <Fragment key={child.key ?? index}>
          {index > 0 ? <View style={[styles.separator, itemStyles.separator]} /> : null}
          {child}
        </Fragment>
      ))}
    </View>
  );
}
