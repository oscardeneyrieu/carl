import { fireEvent, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { renderWithTheme } from '@/test-utils/render';

import { AnswerBar } from '../answer-bar';

describe('AnswerBar', () => {
  beforeEach(() => jest.clearAllMocks());

  test('au recto, ne propose que « Voir la réponse »', async () => {
    const onReveal = jest.fn();
    await renderWithTheme(<AnswerBar revealed={false} onReveal={onReveal} onAnswer={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Voir la réponse' }));

    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Je savais' })).toBeNull();
  });

  test('au verso, « Je ne savais pas » est à gauche et « Je savais » à droite', async () => {
    await renderWithTheme(<AnswerBar revealed onReveal={jest.fn()} onAnswer={jest.fn()} />);

    const buttons = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);

    expect(buttons).toEqual(['Je ne savais pas', 'Je savais']);
    expect(screen.queryByRole('button', { name: 'Voir la réponse' })).toBeNull();
  });

  test.each([
    ['Je savais', 'known'],
    ['Je ne savais pas', 'unknown'],
  ] as const)('« %s » transmet le résultat %s avec une vibration légère', async (label, result) => {
    const onAnswer = jest.fn();
    await renderWithTheme(<AnswerBar revealed onReveal={jest.fn()} onAnswer={onAnswer} />);

    await fireEvent.press(screen.getByRole('button', { name: label }));

    expect(onAnswer).toHaveBeenCalledWith(result);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    // Une seule vibration par réponse : le bouton n'ajoute pas la sienne.
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  test('une vibration en échec ne bloque pas la réponse', async () => {
    jest.mocked(Haptics.impactAsync).mockRejectedValueOnce(new Error('pas de moteur haptique'));
    const onAnswer = jest.fn();
    await renderWithTheme(<AnswerBar revealed onReveal={jest.fn()} onAnswer={onAnswer} respectBottomInset={false} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Je savais' }));

    expect(onAnswer).toHaveBeenCalledWith('known');
  });

  test('désactivée, elle ignore les appuis', async () => {
    const onAnswer = jest.fn();
    await renderWithTheme(<AnswerBar revealed disabled onReveal={jest.fn()} onAnswer={onAnswer} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Je savais' }));

    expect(onAnswer).not.toHaveBeenCalled();
  });
});
