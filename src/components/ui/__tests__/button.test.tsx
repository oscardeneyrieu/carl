import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test-utils/render';

import { Button } from '../button';

describe('Button', () => {
  test('appelle onPress quand on le touche', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Importer un document" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Importer un document' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('ne réagit pas et annonce son état quand il est désactivé', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Indisponible" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Indisponible' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  test('garde son libellé accessible et signale qu’il est occupé pendant le chargement', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Préparer les questions" onPress={onPress} loading />);

    const button = screen.getByRole('button', { name: 'Préparer les questions' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeBusy();
    expect(screen.queryByText('Préparer les questions')).toBeNull();
  });

  test.each(['primary', 'action', 'outline', 'ghost'] as const)('rend la variante %s en mode sombre', async (variant) => {
    await renderWithTheme(<Button title="Continuer" variant={variant} icon="check" size="lg" />, { preference: 'dark' });

    expect(screen.getByText('Continuer')).toBeOnTheScreen();
  });
});

describe('Button sélectionné', () => {
  test('annonce la sélection en plus du changement de couleur', async () => {
    await renderWithTheme(<Button title="Sombre" variant="primary" selected onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Sombre' })).toBeSelected();
  });
});
