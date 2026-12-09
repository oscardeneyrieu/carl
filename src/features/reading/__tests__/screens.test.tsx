import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';

import { MarkdownView } from '@/components/reading/markdown-view';
import {
  DEFAULT_REVIEW_SETTINGS,
  getQuestion,
  getReadingDocument,
  listDocuments,
  markSectionRead,
  startReminders,
} from '@/db/repositories';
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
jest.mock('@/features/reminders/use-reminders', () => ({ refreshReminders: jest.fn(() => Promise.resolve()) }));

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
  it('reads the parts in one scroll, each closed by its question box, then offers the reminders', async () => {
    const id = seededDocumentId();
    const document = getReadingDocument(mockDb, id)!;
    await renderWithTheme(<ReadingScreen documentId={id} />);

    expect(screen.getByRole('header', { name: 'La courbe de l’oubli' })).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Espacer et se tester' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Voir la réponse' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: '4 questions sur cette partie' }));
    expect(screen.getByText('Question 1 / 4')).toBeTruthy();
    expect(screen.getByText(document.sections[0].questions[0].prompt)).toBeTruthy();
    await answerAll(4);

    expect(screen.getByText('4 questions faites')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Espacer et se tester' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '3 questions sur cette partie' }));
    await answerAll(3);

    expect(screen.getByText('Document lu')).toBeTruthy();
    // Première lecture faite, rappels pas encore en place : rien n'est planifié.
    expect(mockDb.select().from(reviewStates).all().every((state) => state.step === 0)).toBe(true);
    expect(getReadingDocument(mockDb, id)!.sections.every((section) => section.read)).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Mettre en place les rappels' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/reminders/[id]', params: { id: String(id) } });
  });

  it('resumes at the first unread part, after the parts already read', async () => {
    const id = seededDocumentId();
    markSectionRead(mockDb, getReadingDocument(mockDb, id)!.sections[0].id, new Date());
    await renderWithTheme(<ReadingScreen documentId={id} />);

    expect(screen.getByText('4 questions faites')).toBeTruthy();
    expect(screen.getByRole('button', { name: '3 questions sur cette partie' })).toBeTruthy();
  });

  it('closes the box without answering', async () => {
    const id = seededDocumentId();
    await renderWithTheme(<ReadingScreen documentId={id} />);
    await fireEvent.press(screen.getByRole('button', { name: '4 questions sur cette partie' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Fermer l’encadré' }));

    expect(screen.queryByRole('button', { name: 'Voir la réponse' })).toBeNull();
    expect(screen.getByRole('button', { name: '4 questions sur cette partie' })).toBeTruthy();
  });

  it('offers to change the reminders once they run', async () => {
    const id = seededDocumentId();
    for (const section of getReadingDocument(mockDb, id)!.sections) markSectionRead(mockDb, section.id, new Date());
    startReminders(mockDb, id, DEFAULT_REVIEW_SETTINGS, new Date());
    await renderWithTheme(<ReadingScreen documentId={id} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Modifier les rappels' }));

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/reminders/[id]', params: { id: String(id) } });
  });

  it('opens the edit modal or deletes a question from its long-press menu', async () => {
    const id = seededDocumentId();
    const question = getReadingDocument(mockDb, id)!.sections[0].questions[0];
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderWithTheme(<ReadingScreen documentId={id} />);
    await fireEvent.press(screen.getByRole('button', { name: '4 questions sur cette partie' }));

    await fireEvent(screen.getByText(question.prompt), 'longPress');
    const menu = alert.mock.calls[0][2] ?? [];
    await act(async () => menu.find((button) => button.text === 'Modifier')?.onPress?.());
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/question/[id]', params: { id: String(question.id) } });

    await act(async () => menu.find((button) => button.text === 'Supprimer')?.onPress?.());
    const confirm = alert.mock.calls[1][2] ?? [];
    await act(async () => confirm.find((button) => button.text === 'Supprimer')?.onPress?.());

    expect(getQuestion(mockDb, question.id)).toBeNull();
    expect(screen.queryByText(question.prompt)).toBeNull();
    expect(screen.getByText('Question 1 / 3')).toBeTruthy();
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
