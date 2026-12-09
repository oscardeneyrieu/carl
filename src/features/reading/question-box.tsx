import { StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, PressableScale, QuestionCard } from '@/components/ui';
import type { ReadingQuestion } from '@/db/repositories';
import { borders, createThemedStyles, layout, radius, spacing, useTheme } from '@/theme';

/** done : questions faites ; closed : à ouvrir ; open : une question affichée. */
export type QuestionBoxMode = 'done' | 'closed' | 'open';

interface QuestionBoxProps {
  mode: QuestionBoxMode;
  sectionTitle: string;
  questionCount: number;
  question?: ReadingQuestion | null;
  questionIndex?: number;
  revealed?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  onQuestionActions?: (question: ReadingQuestion) => void;
}

const BADGE_SIZE = 40;
const BADGE_ICON = 22;

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.minTouchTarget },
  badge: {
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: borders.rule,
  },
  labels: { flex: 1, gap: spacing.xs },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
});

const useBoxStyles = createThemedStyles((c) => ({
  closed: { backgroundColor: c.sunken, borderWidth: borders.rule, borderColor: c.text },
  open: { backgroundColor: c.sunken, borderWidth: borders.rule, borderColor: c.text },
  done: { backgroundColor: c.sunken },
  badge: { backgroundColor: c.action, borderColor: c.actionBorder },
  doneBadge: { backgroundColor: c.background, borderColor: c.line },
}));

function questionsLabel(count: number): string {
  if (count === 0) return 'Pas de question sur cette partie';
  return count === 1 ? '1 question sur cette partie' : `${count} questions sur cette partie`;
}

function doneLabel(count: number): string {
  if (count === 0) return 'Partie lue';
  return count === 1 ? '1 question faite' : `${count} questions faites`;
}

/**
 * L'encadré de fin de partie, dans le fil du texte : fermé, il annonce les questions ;
 * ouvert, il pose la question en cours (la barre de réponse reste en bas de l'écran) ;
 * fait, il se replie en une ligne.
 */
export function QuestionBox({
  mode,
  sectionTitle,
  questionCount,
  question,
  questionIndex = 0,
  revealed = false,
  onOpen,
  onClose,
  onQuestionActions,
}: QuestionBoxProps) {
  const { colors } = useTheme();
  const boxStyles = useBoxStyles();

  if (mode === 'done') {
    return (
      <View style={[styles.box, boxStyles.done]} accessible accessibilityLabel={`${sectionTitle} : ${doneLabel(questionCount)}`}>
        <View style={styles.row}>
          <View style={[styles.badge, boxStyles.doneBadge]}>
            <Icon name="check" size={BADGE_ICON} />
          </View>
          <AppText tone="secondary">{doneLabel(questionCount)}</AppText>
        </View>
      </View>
    );
  }

  if (mode === 'closed') {
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={questionsLabel(questionCount)}
        accessibilityHint={questionCount === 0 ? 'Passe à la partie suivante.' : 'Ouvre l’encadré et pose la première question.'}
        onPress={onOpen}
        style={[styles.box, boxStyles.closed]}
      >
        <View style={styles.row}>
          <View style={[styles.badge, boxStyles.badge]}>
            <Icon name={questionCount === 0 ? 'chevronRight' : 'learn'} size={BADGE_ICON} color={colors.onAction} />
          </View>
          <View style={styles.labels}>
            <AppText variant="headline">{questionsLabel(questionCount)}</AppText>
            <AppText variant="caption" tone="secondary">
              {questionCount === 0 ? 'Touche pour continuer' : 'Touche pour ouvrir'}
            </AppText>
          </View>
          <Icon name="chevronRight" size={BADGE_ICON} />
        </View>
      </PressableScale>
    );
  }

  return (
    <View style={[styles.box, boxStyles.open]}>
      <View style={styles.meta}>
        <AppText variant="headline" accessibilityRole="header">
          Question {questionIndex + 1} / {questionCount}
        </AppText>
        <Button title="Fermer" variant="ghost" accessibilityLabel="Fermer l’encadré" onPress={onClose} />
      </View>
      {question ? (
        <QuestionCard
          key={question.id}
          question={question.prompt}
          answer={question.answer}
          revealed={revealed}
          topicName={sectionTitle}
          onLongPress={onQuestionActions ? () => onQuestionActions(question) : undefined}
        />
      ) : null}
    </View>
  );
}
