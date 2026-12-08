import { router } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText, Button, ProgressBar, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import { getSettings } from '@/db/repositories';
import { generateChunk } from '@/lib/api';
import { chunkText, countWords, deriveTitle } from '@/lib/chunk-text';
import { borders, createThemedStyles, fontFamilies, layout, spacing, typeScale, useTheme } from '@/theme';

import { pickTextFile, TextFileError, titleFromFileName } from './read-text-file';
import type { GenerateFn } from './run-import';
import { useImport, type ImportState } from './use-import';

const TEXT_MIN_HEIGHT = 220;

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xl },
  field: { gap: spacing.sm },
  input: {
    ...typeScale.body,
    fontFamily: fontFamilies.ui,
    borderWidth: borders.rule,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: layout.minTouchTarget,
  },
  textArea: { minHeight: TEXT_MIN_HEIGHT, textAlignVertical: 'top' },
  actions: { gap: spacing.md },
});

const useInputStyles = createThemedStyles((c) => ({
  input: { borderColor: c.text, color: c.text, backgroundColor: c.background },
}));

const generate: GenerateFn = (request, signal) => generateChunk(request, { signal });

/** « 1 234 mots — 1 morceau » : ce qui partira vers Claude. */
export function sizeSummary(text: string): string {
  const words = countWords(text);
  const chunks = chunkText(text).length;
  const wordLabel = words === 1 ? '1 mot' : `${words.toLocaleString('fr-FR')} mots`;
  const chunkLabel = chunks === 1 ? '1 morceau' : `${chunks} morceaux`;
  return `${wordLabel} — ${chunkLabel}`;
}

function progressTitle(state: Exclude<ImportState, { status: 'idle' }>): string {
  if (state.status === 'running') return `Morceau ${state.current}/${state.total}`;
  if (state.stage === 'save') return 'Questions prêtes, enregistrement interrompu';
  return `Import interrompu au morceau ${state.current}/${state.total}`;
}

interface ImportProgressProps {
  state: Exclude<ImportState, { status: 'idle' }>;
  onCancel: () => void;
  onRetry: () => void;
}

function ImportProgress({ state, onCancel, onRetry }: ImportProgressProps) {
  const running = state.status === 'running';
  const errorMessage = state.status === 'error' ? state.message : null;
  const savedAll = state.status === 'error' && state.stage === 'save';

  // accessibilityLiveRegion n'existe que sur Android : VoiceOver est prévenu ici.
  useEffect(() => {
    if (errorMessage) AccessibilityInfo.announceForAccessibility(errorMessage);
  }, [errorMessage]);

  return (
    <View style={styles.actions}>
      <AppText variant="headline" accessibilityLiveRegion="polite">
        {progressTitle(state)}
      </AppText>
      <ProgressBar
        done={savedAll ? state.total : state.current - 1}
        total={state.total}
        label="Morceaux traités"
        showCount={false}
      />
      {running ? (
        <AppText tone="secondary">Claude découpe le texte en parties et écrit les questions. Garde l’app ouverte.</AppText>
      ) : (
        <AppText selectable accessibilityRole="alert">
          {state.message}
        </AppText>
      )}
      {running ? null : <Button title="Réessayer" icon="review" onPress={onRetry} />}
      <Button title="Annuler l’import" variant="outline" icon="close" onPress={onCancel} />
    </View>
  );
}

export function ImportScreen() {
  const { colors } = useTheme();
  const inputStyles = useInputStyles();
  const [text, setText] = useState('');
  // Découpage et titre recalculés sans bloquer la frappe dans un long texte.
  const deferredText = useDeferredValue(text);
  const [title, setTitle] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [granularity] = useState(() => getSettings(getDb()).defaultGranularity);

  const onDone = useCallback((documentId: number) => {
    setText('');
    setTitle('');
    router.push({ pathname: '/document/[id]', params: { id: String(documentId) } });
  }, []);
  const { state, start, retry, cancel } = useImport(getDb(), generate, { onDone });

  const pickFile = async () => {
    setFileError(null);
    try {
      const picked = await pickTextFile();
      if (!picked) return;
      setText(picked.text);
      setTitle(titleFromFileName(picked.name));
    } catch (error) {
      setFileError(error instanceof TextFileError ? error.message : 'Impossible d’ouvrir le sélecteur de fichiers.');
    }
  };

  const hasText = text.trim().length > 0;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    >
      <ScreenHeader title="Importer" />
      {state.status === 'idle' ? (
        <>
          <AppText tone="secondary">
            Colle un texte de n’importe quelle longueur, ou choisis un fichier .txt ou .md. Carl le découpe en parties et
            prépare les questions.
          </AppText>
          <Button title="Choisir un fichier .txt ou .md" variant="outline" icon="import" onPress={pickFile} />
          {fileError ? (
            <AppText selectable accessibilityRole="alert">
              {fileError}
            </AppText>
          ) : null}

          <View style={styles.field}>
            <AppText variant="headline" nativeID="import-title-label">
              Titre (facultatif)
            </AppText>
            <TextInput
              accessibilityLabelledBy="import-title-label"
              accessibilityLabel="Titre (facultatif)"
              value={title}
              onChangeText={setTitle}
              placeholder={hasText ? deriveTitle(deferredText) : 'Titre du document'}
              placeholderTextColor={colors.textSecondary}
              style={[styles.input, inputStyles.input]}
              returnKeyType="next"
            />
          </View>

          <View style={styles.field}>
            <AppText variant="headline" nativeID="import-text-label">
              Texte
            </AppText>
            <TextInput
              accessibilityLabelledBy="import-text-label"
              accessibilityLabel="Texte"
              value={text}
              onChangeText={setText}
              placeholder="Colle ton texte ici…"
              placeholderTextColor={colors.textSecondary}
              style={[styles.input, styles.textArea, inputStyles.input]}
              multiline
            />
            {hasText ? (
              <AppText variant="caption" tone="secondary">
                {sizeSummary(deferredText)}
              </AppText>
            ) : null}
          </View>

          <Button
            title="Créer les questions"
            size="lg"
            icon="check"
            disabled={!hasText}
            onPress={() => start({ text, title, granularity })}
          />
        </>
      ) : (
        <ImportProgress state={state} onCancel={cancel} onRetry={retry} />
      )}
    </ScrollView>
  );
}
