import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { borders, createThemedStyles, durations, easings, radius, spacing } from '@/theme';

import { AppText } from './app-text';

type Face = 'recto' | 'verso';

export interface QuestionCardProps {
  question: string;
  answer: string;
  /** false : recto (la question) ; true : verso (la question et sa réponse). */
  revealed: boolean;
  topicName?: string;
  /** Ex. « Palier 2 / 6 ». */
  stepLabel?: string;
  /** Appui long : modifier ou supprimer la question. */
  onLongPress?: () => void;
}

const FLIP_TIMING = { duration: durations.flipHalf, easing: easings.inOut };
const FADE_TIMING = { duration: durations.fade, easing: easings.out };
const EDGE_ON = 90;
/** Profondeur de la perspective du retournement (pt). */
const PERSPECTIVE = 1000;
const LONG_PRESS_ACTIONS = [{ name: 'longpress', label: 'Modifier ou supprimer' }];

const styles = StyleSheet.create({
  card: {
    borderWidth: borders.rule,
    borderRadius: radius.sm,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  meta: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  metaTopic: { flexShrink: 1 },
  answer: { borderTopWidth: borders.rule, borderStyle: 'dashed', paddingTop: spacing.lg },
});

const useCardStyles = createThemedStyles((c) => ({
  card: { backgroundColor: c.background, borderColor: c.text },
  answer: { borderTopColor: c.lineStrong },
}));

/**
 * La fiche question de « Relevé » : un cadre au trait de 2 pt.
 * Elle se retourne (rotateY, 2 × 150 ms) quand `revealed` change ; le verso garde
 * la question au-dessus de la réponse. Fondu simple si les animations sont réduites.
 *
 * Pour passer à la question suivante, donnez une `key` propre à chaque question :
 * la nouvelle fiche arrive directement au recto, sans rejouer le retournement.
 * La réponse n'est de toute façon jamais affichée tant que `revealed` est faux.
 */
export function QuestionCard({ question, answer, revealed, topicName, stepLabel, onLongPress }: QuestionCardProps) {
  const cardStyles = useCardStyles();
  const reduceMotion = useReducedMotion();
  const target: Face = revealed ? 'verso' : 'recto';
  const [face, setFace] = useState<Face>(target);
  const rotation = useSharedValue(0);
  const opacity = useSharedValue(1);
  // Dernière face demandée : pas de retournement au montage, même en double rendu de dev.
  const previousTarget = useRef<Face>(target);

  useEffect(() => {
    if (previousTarget.current === target) return;
    previousTarget.current = target;
    const showTarget = () => {
      setFace(target);
      if (reduceMotion) {
        opacity.set(withTiming(1, FADE_TIMING));
      } else {
        rotation.set(-EDGE_ON);
        rotation.set(withTiming(0, FLIP_TIMING));
      }
      if (target === 'verso') {
        AccessibilityInfo.announceForAccessibility(`Réponse : ${answer}`);
      }
    };
    if (reduceMotion) {
      opacity.set(
        withTiming(0, FADE_TIMING, (finished) => {
          if (finished) scheduleOnRN(showTarget);
        }),
      );
    } else {
      rotation.set(
        withTiming(EDGE_ON, FLIP_TIMING, (finished) => {
          if (finished) scheduleOnRN(showTarget);
        }),
      );
    }
    // Seul le changement de face déclenche le retournement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ perspective: PERSPECTIVE }, { rotateY: `${rotation.get()}deg` }],
  }));

  // La réponse disparaît dès que `revealed` repasse à faux, sans attendre la fin du retournement.
  const showAnswer = face === 'verso' && revealed;
  const accessibilityLabel = showAnswer ? `Question : ${question}. Réponse : ${answer}` : `Question : ${question}`;

  const card = (
    <Animated.View style={[styles.card, cardStyles.card, animatedStyle]}>
      {topicName || stepLabel ? (
        <View style={styles.meta}>
          <AppText variant="caption" tone="secondary" style={styles.metaTopic}>
            {topicName}
          </AppText>
          {stepLabel ? <AppText variant="headline">{stepLabel}</AppText> : null}
        </View>
      ) : null}
      <AppText variant="question">{question}</AppText>
      {showAnswer ? (
        <View style={[styles.answer, cardStyles.answer]}>
          <AppText variant="answer" selectable>
            {answer}
          </AppText>
        </View>
      ) : null}
    </Animated.View>
  );

  // Fiche sans action : un bloc lu d'un trait, pas un bouton annoncé « désactivé ».
  if (!onLongPress) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel}>
        {card}
      </View>
    );
  }

  return (
    <Pressable
      onLongPress={onLongPress}
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Appui long pour modifier ou supprimer la question"
      accessibilityActions={LONG_PRESS_ACTIONS}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onLongPress();
      }}
    >
      {card}
    </Pressable>
  );
}
