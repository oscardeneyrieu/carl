import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';

import { borders, createThemedStyles, layout, spacing } from '@/theme';

import { AppText } from './app-text';

export interface StepSliderStop {
  /** Libellé court sous le cran. */
  label: string;
  /** Valeur lue par le lecteur d'écran et affichée au-dessus du curseur. */
  description: string;
}

export interface StepSliderProps {
  label: string;
  stops: readonly StepSliderStop[];
  index: number;
  onChange: (index: number) => void;
}

const THUMB_SIZE = 22;
const DOT_SIZE = 10;
const TRACK_HEIGHT = 2;

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.md },
  value: { flexShrink: 1, textAlign: 'right' },
  rail: { flexDirection: 'row' },
  track: { position: 'absolute', left: 0, right: 0, top: layout.minTouchTarget / 2 - TRACK_HEIGHT / 2, height: TRACK_HEIGHT },
  stop: { flex: 1, alignItems: 'center', minHeight: layout.minTouchTarget + spacing.lg },
  knob: { height: layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
  thumb: { width: THUMB_SIZE, height: THUMB_SIZE, borderRadius: THUMB_SIZE / 2, borderWidth: borders.rule },
  stopLabel: { textAlign: 'center' },
});

const useSliderStyles = createThemedStyles((c) => ({
  track: { backgroundColor: c.lineStrong },
  dot: { backgroundColor: c.text },
  thumb: { backgroundColor: c.action, borderColor: c.text },
}));

/**
 * Curseur à crans (5 positions) : on touche un cran pour le choisir. Le cran actif est un
 * disque plus grand et sa valeur s'affiche en toutes lettres (pas seulement la position).
 * Pour le lecteur d'écran : un contrôle « réglable », glisser vers le haut / le bas.
 */
export function StepSlider({ label, stops, index, onChange }: StepSliderProps) {
  const sliderStyles = useSliderStyles();
  const current = stops[index];

  const select = (next: number) => {
    if (next < 0 || next >= stops.length || next === index) return;
    Haptics.selectionAsync().catch(() => undefined);
    onChange(next);
  };
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') select(index + 1);
    if (event.nativeEvent.actionName === 'decrement') select(index - 1);
  };

  return (
    <View style={styles.root}>
      {/* Lu par le curseur lui-même (nom et valeur) : caché pour ne pas l'entendre deux fois. */}
      <View style={styles.header} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <AppText variant="headline">{label}</AppText>
        <AppText style={styles.value}>{current?.description}</AppText>
      </View>
      <View
        style={styles.rail}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: current?.description, min: 0, max: stops.length - 1, now: index }}
        accessibilityActions={[
          { name: 'increment', label: 'Augmenter' },
          { name: 'decrement', label: 'Diminuer' },
        ]}
        onAccessibilityAction={onAccessibilityAction}
      >
        <View style={[styles.track, sliderStyles.track]} />
        {stops.map((stop, stopIndex) => (
          <Pressable
            key={stop.label}
            style={styles.stop}
            onPress={() => select(stopIndex)}
            accessibilityLabel={`${label} : ${stop.description}`}
          >
            <View style={styles.knob}>
              <View style={stopIndex === index ? [styles.thumb, sliderStyles.thumb] : [styles.dot, sliderStyles.dot]} />
            </View>
            <AppText variant="caption" tone={stopIndex === index ? 'primary' : 'secondary'} style={styles.stopLabel}>
              {stop.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
