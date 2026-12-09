import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { renderWithTheme } from '@/test-utils/render';

import { QuestionCard } from '../question-card';

const QUESTION = 'Que mesure la courbe de l’oubli ?';
const ANSWER = 'La part retenue au fil du temps.';
const FLIP_DURATION_MS = 400;

describe('QuestionCard', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('au recto, montre la question sans la réponse', async () => {
    await renderWithTheme(
      <QuestionCard
        question={QUESTION}
        answer={ANSWER}
        revealed={false}
        topicName="Mémoire"
        stepLabel="Palier 2 / 6"
      />,
    );

    expect(screen.getByText(QUESTION)).toBeOnTheScreen();
    expect(screen.getByText('Palier 2 / 6')).toBeOnTheScreen();
    expect(screen.queryByText(ANSWER)).toBeNull();
    expect(screen.getByLabelText(`Question : ${QUESTION}`)).toBeOnTheScreen();
  });

  test('réserve dès le recto la place de la réponse, masquée : la fiche ne change pas de taille', async () => {
    await renderWithTheme(<QuestionCard question={QUESTION} answer={ANSWER} revealed={false} />);

    // Repère visuel seulement : le lecteur d'écran lit « Question : … » sur la fiche.
    expect(screen.getByText('Réponse cachée', { includeHiddenElements: true })).toBeOnTheScreen();
    // Présente pour occuper sa place, mais cachée au lecteur d'écran et invisible.
    const hidden = screen.getByText(ANSWER, { includeHiddenElements: true });
    expect(hidden).not.toBeVisible();
  });

  test('ouverte au verso, montre la question et la réponse', async () => {
    await renderWithTheme(<QuestionCard question={QUESTION} answer={ANSWER} revealed />);

    expect(screen.getByText(QUESTION)).toBeOnTheScreen();
    expect(screen.getByText(ANSWER)).toBeOnTheScreen();
  });

  test('se retourne et annonce la réponse au lecteur d’écran', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const { rerender } = await renderWithTheme(<QuestionCard question={QUESTION} answer={ANSWER} revealed={false} />);

    await rerender(<QuestionCard question={QUESTION} answer={ANSWER} revealed />);
    await act(() => jest.advanceTimersByTime(FLIP_DURATION_MS));

    expect(screen.getByText(ANSWER)).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(`Réponse : ${ANSWER}`);
  });

  test('revient au recto pour la question suivante', async () => {
    const { rerender } = await renderWithTheme(<QuestionCard question={QUESTION} answer={ANSWER} revealed />);

    await rerender(<QuestionCard question={QUESTION} answer={ANSWER} revealed={false} />);
    await act(() => jest.advanceTimersByTime(FLIP_DURATION_MS));

    expect(screen.queryByText(ANSWER)).toBeNull();
  });

  test('l’appui long déclenche la modification, aussi depuis le lecteur d’écran', async () => {
    const onLongPress = jest.fn();
    await renderWithTheme(
      <QuestionCard question={QUESTION} answer={ANSWER} revealed={false} onLongPress={onLongPress} />,
    );
    const card = screen.getByLabelText(`Question : ${QUESTION}`);

    await fireEvent(card, 'longPress');
    await fireEvent(card, 'accessibilityAction', { nativeEvent: { actionName: 'longpress' } });

    expect(onLongPress).toHaveBeenCalledTimes(2);
  });
});

describe('QuestionCard : confidentialité de la réponse et accessibilité', () => {
  test('ne montre jamais la réponse suivante pendant le retour au recto', async () => {
    const { rerender } = await renderWithTheme(<QuestionCard question={QUESTION} answer={ANSWER} revealed />);

    await rerender(<QuestionCard question="Question suivante ?" answer="Réponse suivante." revealed={false} />);

    expect(screen.queryByText('Réponse suivante.')).toBeNull();
    expect(screen.getByLabelText('Question : Question suivante ?')).toBeOnTheScreen();
  });

  test('sans appui long, la fiche n’est pas annoncée comme désactivée', async () => {
    await renderWithTheme(<QuestionCard question={QUESTION} answer={ANSWER} revealed={false} />);

    const card = screen.getByLabelText(`Question : ${QUESTION}`);

    expect(card).not.toBeDisabled();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
