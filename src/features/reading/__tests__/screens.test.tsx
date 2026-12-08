import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';

import { MarkdownView } from '@/components/reading/markdown-view';
import { getQuestion, getReadingDocument, listDocuments } from '@/db/repositories';
import { reviewStates } from '@/db/schema';
import { seedIfEmpty } from '@/db/seed';
import type { CarlDb } from '@/db/types';
import { QuestionEditScreen } from '@/features/reading/question-edit-screen';
import { ReadingScreen } from '@/features/reading/reading-screen';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';

let mockDb: CarlDb;

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));

function seededDocumentId(): number {
  seedIfEmpty(mockDb, new Date());
  return listDocuments(mockDb)[0].id;
}

async function answerAll(count: number) {
  for (let i = 0; i < count; i += 1) {
    await fireEvent.press(screen.getByRole('button', { name: 'Voir la réponse' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Je savais' }));
  }
}

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

describe('ReadingScreen', () => {
  it('reads every part then its questions, scheduling them for tomorrow', async () => {
    const id = seededDocumentId();
    const document = getReadingDocument(mockDb, id)!;
    await renderWithTheme(<ReadingScreen documentId={id} />);

    expect(screen.getByRole('header', { name: 'La courbe de l’oubli' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Passer aux 4 questions' }));
    expect(screen.getByText(document.sections[0].questions[0].prompt)).toBeTruthy();
    await answerAll(4);

    expect(screen.getByRole('header', { name: 'Espacer et se tester' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Passer aux 3 questions' }));
    await answerAll(3);

    expect(screen.getByText('Document lu')).toBeTruthy();
    expect(mockDb.select().from(reviewStates).all().every((state) => state.step === 1 && state.dueAt !== null)).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Relire depuis le début' }));
    expect(screen.getByRole('header', { name: 'La courbe de l’oubli' })).toBeTruthy();
  });

  it('opens the edit modal or deletes a question from its long-press menu', async () => {
    const id = seededDocumentId();
    const question = getReadingDocument(mockDb, id)!.sections[0].questions[0];
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderWithTheme(<ReadingScreen documentId={id} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Passer aux 4 questions' }));

    await fireEvent(screen.getByText(question.prompt), 'longPress');
    const menu = alert.mock.calls[0][2] ?? [];
    await act(async () => menu.find((button) => button.text === 'Modifier')?.onPress?.());
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/question/[id]', params: { id: String(question.id) } });

    await act(async () => menu.find((button) => button.text === 'Supprimer')?.onPress?.());
    const confirm = alert.mock.calls[1][2] ?? [];
    await act(async () => confirm.find((button) => button.text === 'Supprimer')?.onPress?.());

    expect(getQuestion(mockDb, question.id)).toBeNull();
    expect(screen.queryByText(question.prompt)).toBeNull();
  });

  it('shows a clear message for an unknown document', async () => {
    await renderWithTheme(<ReadingScreen documentId={0} />);

    expect(screen.getByText('Document introuvable')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe('QuestionEditScreen', () => {
  it('saves the edited question and closes', async () => {
    const id = seededDocumentId();
    const question = getReadingDocument(mockDb, id)!.sections[0].questions[0];
    await renderWithTheme(<QuestionEditScreen questionId={question.id} />);

    await fireEvent.changeText(screen.getByLabelText('Question'), '  Nouvelle question ?  ');
    await fireEvent.changeText(screen.getByLabelText('Réponse'), 'Nouvelle réponse.');
    await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(getQuestion(mockDb, question.id)).toMatchObject({ prompt: 'Nouvelle question ?', answer: 'Nouvelle réponse.' });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('blocks saving an empty field', async () => {
    const id = seededDocumentId();
    const question = getReadingDocument(mockDb, id)!.sections[0].questions[0];
    await renderWithTheme(<QuestionEditScreen questionId={question.id} />);

    await fireEvent.changeText(screen.getByLabelText('Réponse'), '   ');

    expect(screen.getByText('La question et la réponse ne peuvent pas être vides.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('handles a missing question', async () => {
    await renderWithTheme(<QuestionEditScreen questionId={999} />);

    expect(screen.getByText('Question introuvable')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Fermer' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe('MarkdownView', () => {
  it('renders headings, emphasis, lists and quotes as text', async () => {
    await renderWithTheme(<MarkdownView markdown={'## Titre\n\nUn **mot** et *un autre*.\n\n1. un\n2. deux\n\n- puce\n\n> cité'} />);

    expect(screen.getByRole('header', { name: 'Titre' })).toBeTruthy();
    expect(screen.getByText('mot')).toBeTruthy();
    expect(screen.getByText('un autre')).toBeTruthy();
    expect(screen.getByText('2.')).toBeTruthy();
    expect(screen.queryByText('–')).toBeNull();
    expect(screen.getByText('–', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('cité')).toBeTruthy();
  });

  it('lets inline runs inherit the block style (heading size, quote tone)', async () => {
    await renderWithTheme(<MarkdownView markdown={'## Titre\n\n> cité'} />);

    const header = screen.getByRole('header', { name: 'Titre' });
    expect(StyleSheet.flatten(header.props.style).fontSize).toBe(21);
    for (const run of [screen.getByText('Titre'), screen.getByText('cité')]) {
      const own = StyleSheet.flatten(run.props.style) ?? {};
      expect(own.fontSize).toBeUndefined();
      expect(own.color).toBeUndefined();
    }
  });
});
