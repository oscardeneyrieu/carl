import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { borders, createThemedStyles, layout, radius, spacing, useTheme, type SemanticColors } from '@/theme';

import { AppText, type TextTone } from './app-text';
import { Icon, type IconName } from './icon';
import { PressableScale } from './pressable-scale';

export type ButtonVariant = 'primary' | 'action' | 'outline' | 'ghost';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  /** primary : action principale ; action : cyan (réviser, « Je savais ») ; outline : secondaire ; ghost : lien. */
  variant?: ButtonVariant;
  /** md : 48 pt ; lg : 64 pt, icône au-dessus du libellé (zone de réponse). */
  size?: ButtonSize;
  icon?: IconName;
  loading?: boolean;
  /** Choix actif dans un groupe (ex. thème) : annoncé et marqué d'une coche, pas seulement par la couleur. */
  selected?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  /** Libellé lu par le lecteur d'écran quand le titre seul ne suffit pas (ex. « Heure du rappel, 08:00 »). */
  accessibilityLabel?: string;
  /** radio : option d'un groupe à choix unique ; checkbox : case à cocher. Annoncées cochées ou non. */
  accessibilityRole?: 'button' | 'radio' | 'checkbox';
  /** Mise en page seulement (marges, flex) : l'identité visuelle vient de la variante. */
  style?: StyleProp<ViewStyle>;
  /** Vibration au contact (par défaut). À couper quand l'action a sa propre vibration. */
  haptic?: boolean;
}

const ICON_SIZE_MD = 20;
const ICON_SIZE_LG = 22;
/** Un peu plus épais que les icônes seules : le trait tient face au libellé gras. */
const ICON_STROKE = 2.4;

const toneByVariant: Record<ButtonVariant, TextTone> = {
  primary: 'onInverse',
  action: 'onAction',
  outline: 'primary',
  ghost: 'primary',
};

function contentColor(variant: ButtonVariant, c: SemanticColors): string {
  if (variant === 'primary') return c.onInverse;
  if (variant === 'action') return c.onAction;
  return c.text;
}

const useVariantStyles = createThemedStyles((c) => ({
  primary: { backgroundColor: c.inverse },
  action: { backgroundColor: c.action, borderWidth: borders.rule, borderColor: c.actionBorder },
  outline: { backgroundColor: c.background, borderWidth: borders.rule, borderColor: c.text },
  ghost: { backgroundColor: 'transparent' },
}));

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  md: { minHeight: layout.minTouchTarget, flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm },
  lg: {
    minHeight: layout.answerButtonHeight,
    flexDirection: 'column',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    // Libellé sur une ligne même à deux boutons côte à côte (« Je ne savais pas »).
    paddingHorizontal: spacing.sm,
  },
  disabled: { opacity: 0.45 },
  label: { textAlign: 'center' },
  ghostLabel: { textDecorationLine: 'underline' },
});

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  selected,
  disabled = false,
  accessibilityHint,
  accessibilityLabel,
  accessibilityRole = 'button',
  style,
  haptic = true,
}: ButtonProps) {
  const { colors } = useTheme();
  const variantStyles = useVariantStyles();
  const isInactive = disabled || loading;
  const color = contentColor(variant, colors);
  const shownIcon: IconName | undefined = selected ? 'check' : icon;

  return (
    <PressableScale
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={
        accessibilityRole === 'radio' || accessibilityRole === 'checkbox'
          ? { disabled: isInactive, busy: loading, checked: selected ?? false }
          : { disabled: isInactive, busy: loading, selected }
      }
      disabled={isInactive}
      haptic={haptic}
      onPress={onPress}
      containerStyle={style}
      style={[styles.base, styles[size], variantStyles[variant], disabled && styles.disabled]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {shownIcon ? (
            <Icon
              name={shownIcon}
              size={size === 'lg' ? ICON_SIZE_LG : ICON_SIZE_MD}
              color={color}
              strokeWidth={ICON_STROKE}
            />
          ) : null}
          <View>
            <AppText
              variant="label"
              tone={toneByVariant[variant]}
              style={[styles.label, variant === 'ghost' && styles.ghostLabel]}
            >
              {title}
            </AppText>
          </View>
        </>
      )}
    </PressableScale>
  );
}
