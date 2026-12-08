import { StyleSheet, Text, type TextProps } from 'react-native';

import { createThemedStyles, typeScale, type TypeVariant } from '@/theme';

/** Couleur du texte, toujours tirée du thème. */
export type TextTone = 'primary' | 'secondary' | 'onAction' | 'onInverse';

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  tone?: TextTone;
}

const variantStyles = StyleSheet.create(typeScale);

const useToneStyles = createThemedStyles((c) => ({
  primary: { color: c.text },
  secondary: { color: c.textSecondary },
  onAction: { color: c.onAction },
  onInverse: { color: c.onInverse },
}));

/** Seul composant de texte des écrans : aucune taille ni couleur en dur ailleurs. */
export function AppText({ variant = 'body', tone = 'primary', style, ...props }: AppTextProps) {
  const tones = useToneStyles();
  return <Text {...props} style={[variantStyles[variant], tones[tone], style]} />;
}
