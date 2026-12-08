import { StyleSheet, View } from 'react-native';

import { borders, createThemedStyles, spacing } from '@/theme';

import { AppText } from './app-text';

export interface ProgressBarProps {
  /** Éléments terminés. */
  done: number;
  total: number;
  /** Libellé lu par le lecteur d'écran, ex. « Questions révisées ». */
  label: string;
  /** Affiche « 5 / 12 » au-dessus de la barre. */
  showCount?: boolean;
}

/** Au-delà, une barre continue remplace les graduations. */
const MAX_TICKS = 24;
const TICK_HEIGHT = 8;

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  ticks: { flexDirection: 'row', gap: 3, height: TICK_HEIGHT },
  tick: { flex: 1 },
  track: { height: TICK_HEIGHT, flexDirection: 'row' },
});

const useBarStyles = createThemedStyles((c) => ({
  todo: { backgroundColor: c.line },
  done: { backgroundColor: c.text },
  current: { backgroundColor: c.action, borderWidth: borders.hairline, borderColor: c.actionBorder },
}));

/** Borne les valeurs reçues (jamais de barre négative ni débordante). */
export function clampProgress(done: number, total: number): { done: number; total: number } {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const safeDone = Number.isFinite(done) ? Math.min(Math.max(0, Math.floor(done)), safeTotal) : 0;
  return { done: safeDone, total: safeTotal };
}

/**
 * Progression façon « Relevé » : une graduation par élément (la prochaine en cyan),
 * ou une barre continue au-delà de 24 éléments.
 */
export function ProgressBar({ done: rawDone, total: rawTotal, label, showCount = true }: ProgressBarProps) {
  const barStyles = useBarStyles();
  const { done, total } = clampProgress(rawDone, rawTotal);
  const remaining = Math.max(total - done, 0);

  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: total, now: done, text: `${done} sur ${total}` }}
    >
      {showCount ? (
        <AppText variant="counter">
          {done} / {total}
        </AppText>
      ) : null}
      {total <= MAX_TICKS ? (
        <View style={styles.ticks}>
          {Array.from({ length: total }, (_, index) => (
            <View
              key={index}
              style={[
                styles.tick,
                index < done ? barStyles.done : index === done ? barStyles.current : barStyles.todo,
              ]}
            />
          ))}
        </View>
      ) : (
        <View style={styles.track}>
          <View style={[barStyles.done, { flex: done }]} />
          <View style={[barStyles.todo, { flex: remaining }]} />
        </View>
      )}
    </View>
  );
}
