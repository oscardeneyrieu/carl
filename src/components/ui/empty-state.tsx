import { StyleSheet, View } from 'react-native';

import { borders, createThemedStyles, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Icon, type IconName } from './icon';

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  message: string;
  /** Action proposée : un écran vide invite à agir. */
  actionLabel?: string;
  onAction?: () => void;
  /** Couleur du losange : violet par défaut, vert acide pour ce qui attend (« à réviser »). */
  tone?: 'accent' | 'highlight';
}

const GLYPH_SIZE = 64;
const MESSAGE_MAX_WIDTH = 300;

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl },
  glyph: {
    width: GLYPH_SIZE,
    height: GLYPH_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: borders.rule,
    transform: [{ rotate: '45deg' }],
  },
  glyphInner: { transform: [{ rotate: '-45deg' }] },
  title: { textAlign: 'center', marginTop: spacing.sm },
  message: { textAlign: 'center', maxWidth: MESSAGE_MAX_WIDTH },
  action: { marginTop: spacing.sm },
});

const useEmptyStyles = createThemedStyles((c) => ({
  accent: { backgroundColor: c.accent, borderColor: c.onAccent },
  highlight: { backgroundColor: c.highlight, borderColor: c.onHighlight },
}));

/** État vide : un repère en losange, un titre, une phrase utile, et l'action à faire. */
export function EmptyState({ icon, title, message, actionLabel, onAction, tone = 'accent' }: EmptyStateProps) {
  const { colors } = useTheme();
  const emptyStyles = useEmptyStyles();
  return (
    <View style={styles.root}>
      <View style={[styles.glyph, emptyStyles[tone]]}>
        <View style={styles.glyphInner}>
          <Icon name={icon} size={26} color={tone === 'accent' ? colors.onAccent : colors.onHighlight} />
        </View>
      </View>
      <AppText variant="title" style={styles.title} accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="body" tone="secondary" style={styles.message}>
        {message}
      </AppText>
      {actionLabel && onAction ? (
        <Button style={styles.action} title={actionLabel} onPress={onAction} variant="primary" />
      ) : null}
    </View>
  );
}
