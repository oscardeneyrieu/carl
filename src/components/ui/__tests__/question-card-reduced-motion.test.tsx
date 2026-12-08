import { act, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { renderWithTheme } from '@/test-utils/render';

import { QuestionCard } from '../question-card';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { ...actual, __esModule: true, default: actual.default, useReducedMotion: () => true };
});

const QUESTION = 'Combien de paliers compte le calendrier ?';
const ANSWER = 'Six : 1, 7, 30, 90, 180 et 365 jours.';
const FADE_DURATION_MS = 400;

describe('QuestionCard avec « Réduire les animations »', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('passe au verso par un fondu et annonce toujours la réponse', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const { rerender } = await renderWithTheme(<QuestionCard question={QUESTION} answer={ANSWER} revealed={false} />);

    await rerender(<QuestionCard question={QUESTION} answer={ANSWER} revealed />);
    await act(() => jest.advanceTimersByTime(FADE_DURATION_MS));

    expect(screen.getByText(ANSWER)).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(`Réponse : ${ANSWER}`);
  });
});
