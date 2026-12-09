import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createThemedStyles, layout, spacing } from '@/theme';

import { Button } from './button';

export type AnswerResult = 'known' | 'unknown';

export interface AnswerBarProps {
  /** false : un seul bouton « Voir la réponse » ; true : « Je ne savais pas » / « Je savais ». */
  revealed: boolean;
  onReveal: () => void;
  onAnswer: (result: AnswerResult) => void;
  disabled?: boolean;
  /** Ajoute la marge de la zone sûre du bas (barre fixée en bas d'écran). */
  respectBottomInset?: boolean;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.md,
  },
  cell: { flex: 1 },
});

const useBarStyles = createThemedStyles((c) => ({
  bar: { backgroundColor: c.background },
}));

function answer(result: AnswerResult, onAnswer: (result: AnswerResult) => void) {
  // Même instant que le retour visuel ; l'échec de l'haptique (web, matériel) ne bloque rien.
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  onAnswer(result);
}

/**
 * Zone de réponse fixée en bas de l'écran, toujours à la même hauteur.
 * « Voir la réponse » occupe exactement la place des deux boutons de réponse :
 * le pouce ne bouge jamais. « Je ne savais pas » est toujours à gauche.
 */
export function AnswerBar({
  revealed,
  onReveal,
  onAnswer,
  disabled = false,
  respectBottomInset = true,
}: AnswerBarProps) {
  const barStyles = useBarStyles();
  const insets = useSafeAreaInsets();
  const bottomPadding = respectBottomInset ? Math.max(insets.bottom, spacing.md) : spacing.md;
  const bottomInset = useMemo(() => ({ paddingBottom: bottomPadding }), [bottomPadding]);
  return (
    <View style={[styles.row, barStyles.bar, bottomInset]}>
      {revealed ? (
        <>
          <Button
            style={styles.cell}
            size="lg"
            variant="outline"
            icon="cross"
            title="Je ne savais pas"
            disabled={disabled}
            haptic={false}
            onPress={() => answer('unknown', onAnswer)}
          />
          <Button
            style={styles.cell}
            size="lg"
            variant="action"
            icon="check"
            title="Je savais"
            disabled={disabled}
            haptic={false}
            onPress={() => answer('known', onAnswer)}
          />
        </>
      ) : (
        <Button
          style={styles.cell}
          size="lg"
          variant="primary"
          icon="eye"
          title="Voir la réponse"
          disabled={disabled}
          onPress={onReveal}
        />
      )}
    </View>
  );
}
