import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { BigShouldersDisplay_700Bold, BigShouldersDisplay_800ExtraBold } from '@expo-google-fonts/big-shoulders-display';
import { Literata_400Regular, Literata_600SemiBold } from '@expo-google-fonts/literata';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppText } from '@/components/ui';
import { useThemedStackOptions } from '@/components/navigation/tab-stack';
import { getDb } from '@/db/client';
import { getSettings } from '@/db/repositories';
import { useDatabase } from '@/db/use-database';
import { useReminders } from '@/features/reminders/use-reminders';
import { spacing, ThemeProvider, useTheme, type ThemePreference } from '@/theme';

// Rejet sans conséquence : l'écran de lancement peut déjà être masqué (rechargement à chaud).
SplashScreen.preventAutoHideAsync().catch(() => undefined);

const styles = StyleSheet.create({
  root: { flex: 1 },
  failure: { flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
});

/** Monté une fois la base prête : rappels quotidiens et ouverture depuis une notification. */
function ReminderSync() {
  useReminders();
  return null;
}

function ThemedStack() {
  const { scheme, colors } = useTheme();
  const stackOptions = useThemedStackOptions();
  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.text,
        background: colors.background,
        card: colors.background,
        text: colors.text,
        border: colors.line,
        notification: colors.action,
      },
    };
  }, [scheme, colors]);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ReminderSync />
      <Stack screenOptions={stackOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="question/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
      </Stack>
    </NavigationThemeProvider>
  );
}

function DatabaseFailure({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.failure, { backgroundColor: colors.background }]} accessibilityRole="alert">
      <AppText variant="title">Démarrage impossible</AppText>
      <AppText selectable>{message}</AppText>
      <AppText tone="secondary">Ferme puis rouvre l’app. Si le problème continue, réinstalle-la.</AppText>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Literata_400Regular,
    Literata_600SemiBold,
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_700Bold,
    BigShouldersDisplay_700Bold,
    BigShouldersDisplay_800ExtraBold,
  });
  const database = useDatabase();
  // En cas d'échec des polices, l'app démarre quand même avec les polices système.
  const fontsReady = fontsLoaded || fontError !== null;
  const ready = fontsReady && database.state !== 'loading';

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  // Thème enregistré dans les Réglages, lu une fois la base prête ; base en échec : celui du téléphone.
  const themePreference = useMemo<ThemePreference>(
    () => (database.state === 'ready' ? getSettings(getDb()).theme : 'system'),
    [database.state],
  );

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider initialPreference={themePreference}>
        {database.state === 'error' ? <DatabaseFailure message={database.message} /> : <ThemedStack />}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
