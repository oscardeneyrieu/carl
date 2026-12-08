import { Stack } from 'expo-router';
import type { ReactNode } from 'react';

import { fontFamilies, typeScale, useTheme } from '@/theme';

export interface ScreenHeaderProps {
  title: string;
  /** Action à droite (ex. engrenage des Réglages) : un contrôle avec son propre libellé accessible. */
  right?: ReactNode;
  /** Masque le titre (écrans plein cadre comme le graphe). */
  hidden?: boolean;
}

/**
 * Règle l'en-tête NATIF de la pile (pas de fausse barre dessinée à la main) :
 * titre en Big Shoulders, fond et encre du thème, pas d'ombre.
 */
export function ScreenHeader({ title, right, hidden = false }: ScreenHeaderProps) {
  const { colors } = useTheme();
  return (
    <Stack.Screen
      options={{
        title,
        headerShown: !hidden,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fontFamilies.display, fontSize: typeScale.title.fontSize, color: colors.text },
        headerBackButtonDisplayMode: 'minimal',
        headerRight: right ? () => right : undefined,
      }}
    />
  );
}
