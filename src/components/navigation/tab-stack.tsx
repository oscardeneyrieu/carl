import { Stack } from 'expo-router';
import type { ComponentProps } from 'react';

import { fontFamilies, typeScale, useTheme } from '@/theme';

type StackOptions = NonNullable<ComponentProps<typeof Stack>['screenOptions']>;

/** En-têtes natifs au thème : titre en Big Shoulders, fond de page, sans ombre. */
export function useThemedStackOptions(): StackOptions {
  const { colors } = useTheme();
  return {
    contentStyle: { backgroundColor: colors.background },
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.text,
    headerTitleStyle: { fontFamily: fontFamilies.display, fontSize: typeScale.title.fontSize, color: colors.text },
    headerBackButtonDisplayMode: 'minimal',
  };
}

/** Pile native d'un onglet. */
export function TabStack() {
  return <Stack screenOptions={useThemedStackOptions()} />;
}
