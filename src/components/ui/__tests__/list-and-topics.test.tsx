import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test-utils/render';
import { topicPatterns } from '@/theme';

import { EmptyState } from '../empty-state';
import { ListItem, ListSection } from '../list-item';
import { TopicChip } from '../topic-chip';
import { TopicMark } from '../topic-mark';

describe('TopicChip', () => {
  test('annonce le sujet et son état sélectionné', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<TopicChip name="Mémoire" pattern="hatch" selected onPress={onPress} />);

    const chip = screen.getByRole('button', { name: 'Sujet Mémoire' });
    await fireEvent.press(chip);

    expect(chip).toBeSelected();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('sans action, il est affiché mais pas activable', async () => {
    await renderWithTheme(<TopicChip name="Monnaie" pattern="dots" />);

    expect(screen.getByRole('button', { name: 'Sujet Monnaie' })).toBeDisabled();
  });
});

describe('TopicMark', () => {
  test.each(topicPatterns)('dessine le motif %s', async (pattern) => {
    const { toJSON } = await renderWithTheme(<TopicMark pattern={pattern} />);

    expect(toJSON()).not.toBeNull();
  });
});

describe('ListItem et ListSection', () => {
  test('une ligne touchable lit son titre, son sous-titre et sa valeur', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <ListSection>
        <ListItem title="Mémoire et apprentissage" subtitle="4 documents" value="38" onPress={onPress} />
        <ListItem title="Histoire de la monnaie" subtitle="2 documents" />
      </ListSection>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Mémoire et apprentissage, 4 documents, 38' }));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Histoire de la monnaie')).toBeOnTheScreen();
  });

  test('vibre à l’appui confirmé d’une ligne touchable', async () => {
    const { selectionAsync } = jest.requireMock<typeof import('expo-haptics')>('expo-haptics');
    jest.mocked(selectionAsync).mockClear();
    const onPress = jest.fn();
    await renderWithTheme(<ListItem title="Chimie" onPress={onPress} />);

    await fireEvent(screen.getByRole('button', { name: 'Chimie' }), 'pressIn');
    expect(selectionAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Chimie' }));

    expect(selectionAsync).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('l’appui long est transmis', async () => {
    const onLongPress = jest.fn();
    await renderWithTheme(<ListItem title="Biologie" onLongPress={onLongPress} />);

    await fireEvent(screen.getByText('Biologie'), 'longPress');

    expect(onLongPress).toHaveBeenCalledTimes(1);
  });
});

describe('EmptyState', () => {
  test('propose l’action quand elle est fournie', async () => {
    const onAction = jest.fn();
    await renderWithTheme(
      <EmptyState
        icon="check"
        title="Rien à réviser"
        message="Prochaine révision demain."
        actionLabel="Importer"
        onAction={onAction}
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Importer' }));

    expect(screen.getByRole('header', { name: 'Rien à réviser' })).toBeOnTheScreen();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test('sans action, n’affiche aucun bouton', async () => {
    await renderWithTheme(<EmptyState icon="flag" title="Aucun sujet" message="Importez un premier document." />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('ListItem : accessibilité', () => {
  test('une ligne d’information n’est ni un bouton ni « désactivée »', async () => {
    await renderWithTheme(<ListItem title="Chimie" subtitle="3 documents" />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByLabelText('Chimie, 3 documents')).not.toBeDisabled();
  });

  test('l’appui long est aussi proposé au lecteur d’écran', async () => {
    const onLongPress = jest.fn();
    await renderWithTheme(<ListItem title="Droit" onLongPress={onLongPress} />);

    await fireEvent(screen.getByRole('button', { name: 'Droit' }), 'accessibilityAction', {
      nativeEvent: { actionName: 'longpress' },
    });

    expect(onLongPress).toHaveBeenCalledTimes(1);
  });
});
