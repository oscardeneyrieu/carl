import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';

import { AppText, Button, ProgressBar } from '@/components/ui';
import { spacing } from '@/theme';

import type { ImportState } from './use-import';

export type ImportProgressState = Extract<ImportState, { status: 'analyzing' | 'generating' | 'error' }>;

const styles = StyleSheet.create({
  root: { gap: spacing.md },
});

function progressTitle(state: ImportProgressState): string {
  if (state.status === 'analyzing') return 'Analyse du document';
  if (state.status === 'generating') return `Morceau ${state.current}/${state.total}`;
  if (state.stage === 'input') return 'Import impossible';
  if (state.stage === 'analysis') return 'Analyse interrompue';
  return `Import interrompu au morceau ${state.current}/${state.total}`;
}

function progressHint(state: ImportProgressState): string {
  if (state.status === 'analyzing') {
    return 'Claude lit le document entier : titre, sujet et notions sur lesquelles la suite s’appuie. Garde l’app ouverte.';
  }
  return 'Claude découpe le texte en parties et écrit les questions. Garde l’app ouverte.';
}

/** Done / total de la barre : l'analyse compte comme une étape avant les morceaux. */
function progressValues(state: ImportProgressState): { done: number; total: number } {
  const total = Math.max(state.status === 'analyzing' ? 1 : state.total, 1) + 1;
  if (state.status === 'analyzing' || (state.status === 'error' && state.stage !== 'generation')) return { done: 0, total };
  return { done: state.current, total };
}

interface ImportProgressProps {
  state: ImportProgressState;
  onCancel: () => void;
  onRetry: () => void;
}

/** Progression de l'import : « Analyse du document », puis « Morceau 3/8 » ; en cas d'erreur, Réessayer / Annuler. */
export function ImportProgress({ state, onCancel, onRetry }: ImportProgressProps) {
  const errorMessage = state.status === 'error' ? state.message : null;
  const { done, total } = progressValues(state);

  const canRetry = state.status === 'error' && state.stage !== 'input';

  // Sur Android, le rôle « alert » suffit ; VoiceOver est prévenu ici.
  useEffect(() => {
    if (errorMessage && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(errorMessage);
  }, [errorMessage]);

  return (
    <View style={styles.root}>
      <AppText variant="headline" accessibilityLiveRegion="polite">
        {progressTitle(state)}
      </AppText>
      <ProgressBar done={done} total={total} label="Avancement de l’import" showCount={false} />
      {errorMessage === null ? (
        <AppText tone="secondary">{progressHint(state)}</AppText>
      ) : (
        <AppText selectable accessibilityRole="alert">
          {errorMessage}
        </AppText>
      )}
      {canRetry ? <Button title="Réessayer" icon="review" onPress={onRetry} /> : null}
      <Button title="Annuler l’import" variant="outline" icon="close" onPress={onCancel} />
    </View>
  );
}
