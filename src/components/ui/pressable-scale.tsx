import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { bezierPoints, durations, pressedScale } from '@/theme';

const PRESS_TRANSITION = {
  transitionProperty: 'transform',
  transitionDuration: durations.press,
  transitionTimingFunction: cubicBezier(...bezierPoints.out),
} as const;
const REST = { ...PRESS_TRANSITION, transform: [{ scale: 1 }] };
const PRESSED = { ...PRESS_TRANSITION, transform: [{ scale: pressedScale }] };
/** Le doigt peut glisser de 16 pt hors de la surface sans annuler l'appui. */
const PRESS_RETENTION = { top: 16, bottom: 16, left: 16, right: 16 };

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  /** Style de la surface animée (fond, bordure, dimensions). */
  style?: StyleProp<ViewStyle>;
  /** Style du conteneur d'appui (marges, flex). */
  containerStyle?: StyleProp<ViewStyle>;
  /** Petite vibration au contact (par défaut). Désactivée quand l'action a déjà la sienne. */
  haptic?: boolean;
}

/**
 * Surface pressable qui se rétracte à 0,95 dès l'appui (transition CSS Reanimated,
 * sur le thread UI) ; une petite vibration confirme l'appui.
 * Sans animation si « Réduire les animations » est actif ; la vibration reste.
 */
export function PressableScale({
  children,
  style,
  containerStyle,
  haptic = true,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: PressableScaleProps) {
  const [pressed, setPressed] = useState(false);
  const reduceMotion = useReducedMotion();
  const motionStyle = pressed && !reduceMotion ? PRESSED : REST;

  return (
    <Pressable
      {...props}
      style={containerStyle}
      pressRetentionOffset={PRESS_RETENTION}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPress={(event) => {
        // À l'appui confirmé, pas au simple contact (qui peut être le début d'un défilement).
        // L'échec de l'haptique (web, matériel sans moteur) ne bloque rien.
        if (haptic) Haptics.selectionAsync().catch(() => undefined);
        onPress?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
    >
      <Animated.View style={[style, motionStyle]}>{children}</Animated.View>
    </Pressable>
  );
}
