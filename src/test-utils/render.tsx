import { render, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider, type ThemePreference } from '@/theme';

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const ROOT_STYLE = { flex: 1 };

interface ThemedRenderOptions extends RenderOptions {
  preference?: ThemePreference;
}

/** Rend un composant dans le thème et la zone sûre de l'app. */
export function renderWithTheme(ui: ReactElement, { preference = 'light', ...options }: ThemedRenderOptions = {}) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <GestureHandlerRootView style={ROOT_STYLE}>
        <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
          <ThemeProvider initialPreference={preference}>{children}</ThemeProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }
  return render(ui, { wrapper: Wrapper, ...options });
}
