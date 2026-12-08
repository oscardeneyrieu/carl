import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnswerBar, AppText, ProgressBar, QuestionCard, type AnswerResult } from '@/components/ui';
import { borders, createThemedStyles, spacing } from '@/theme';

const DEMO_QUESTIONS = [
  {
    question: 'Pourquoi des révisions espacées retiennent-elles mieux que des révisions groupées ?',
    answer:
      "Chaque rappel fait après un début d'oubli demande un effort de récupération, et cet effort consolide la trace bien plus qu'une relecture immédiate.",
  },
  {
    question: "Que mesure la courbe de l'oubli d'Ebbinghaus ?",
    answer: "La part d'informations encore retenue au fil du temps, qui chute vite les premières heures puis se stabilise.",
  },
];

const styles = StyleSheet.create({
  frame: { borderWidth: borders.rule, gap: spacing.lg, paddingTop: spacing.lg },
  inner: { paddingHorizontal: spacing.lg, gap: spacing.lg },
});

const useDemoStyles = createThemedStyles((c) => ({
  frame: { borderColor: c.lineStrong },
}));

function demoHint(revealed: boolean, lastResult: AnswerResult | null): string {
  if (revealed) return 'Répondez : saviez-vous la réponse ?';
  if (lastResult === 'known') return 'Dernière réponse : je savais.';
  if (lastResult === 'unknown') return 'Dernière réponse : je ne savais pas.';
  return 'Touchez « Voir la réponse ».';
}

/** Mini-session : fiche, progression et zone de réponse, comme dans Réviser. */
export function QuestionDemo() {
  const demoStyles = useDemoStyles();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [lastResult, setLastResult] = useState<AnswerResult | null>(null);
  const current = DEMO_QUESTIONS[index % DEMO_QUESTIONS.length];

  const handleAnswer = (result: AnswerResult) => {
    setLastResult(result);
    setRevealed(false);
    setIndex((value) => value + 1);
  };

  return (
    <View style={[styles.frame, demoStyles.frame]}>
      <View style={styles.inner}>
        <ProgressBar done={index % 12} total={12} label="Questions révisées" />
        <QuestionCard
          key={index}
          question={current.question}
          answer={current.answer}
          revealed={revealed}
          topicName="Mémoire et apprentissage"
          stepLabel="Palier 2 / 6"
          onLongPress={() => setLastResult(null)}
        />
        <AppText variant="caption" tone="secondary" accessibilityLiveRegion="polite">
          {demoHint(revealed, lastResult)}
        </AppText>
      </View>
      <AnswerBar respectBottomInset={false} revealed={revealed} onReveal={() => setRevealed(true)} onAnswer={handleAnswer} />
    </View>
  );
}
