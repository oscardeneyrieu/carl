import { router } from 'expo-router';
import { useCallback, useDeferredValue, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Button, ChoiceGroup, ScreenHeader, type ChoiceOption } from '@/components/ui';
import { getDb } from '@/db/client';
import { getSettings } from '@/db/repositories';
import type { Granularity } from '@/db/schema';
import { analyzeText, extractFile, generateChunk } from '@/lib/api';
import { chunkText, countWords } from '@/lib/chunk-text';
import { GRANULARITY_OPTIONS } from '@/lib/granularity';
import { layout, spacing } from '@/theme';

import { ImportConfirm } from './import-confirm';
import { ImportProgress } from './import-progress';
import { LabeledInput } from './labeled-input';
import { titleFromUploadName, type FileSource } from './pick-upload-file';
import { pickTextFile, TextFileError, titleFromFileName } from './read-text-file';
import { useImport, type ImportRequest, type ImportServices } from './use-import';
import { useSourceFile, type ExtractFn, type SourceFileState } from './use-source-file';

type Source = FileSource | 'text';

const SOURCE_OPTIONS: readonly ChoiceOption<Source>[] = [
  { value: 'pdf', label: 'PDF', description: 'Le texte du PDF est lu sur le serveur. Les images et les PDF scannés ne sont pas lus.' },
  { value: 'pptx', label: 'PowerPoint', description: 'Le texte des diapositives et de leurs notes, dans l’ordre.' },
  { value: 'text', label: 'Texte', description: 'Un texte collé, ou un fichier .txt ou .md.' },
];

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xl },
  group: { gap: spacing.md },
});

const services: ImportServices = {
  analyze: (request, signal) => analyzeText(request, { signal }),
  generate: (request, signal) => generateChunk(request, { signal }),
};
const extract: ExtractFn = (file, signal) => extractFile(file, { signal });

/** « 1 234 mots — 1 morceau » : ce qui partira vers Claude. */
export function sizeSummary(text: string): string {
  const words = countWords(text);
  const chunks = chunkText(text).length;
  const wordLabel = words === 1 ? '1 mot' : `${words.toLocaleString('fr-FR')} mots`;
  const chunkLabel = chunks === 1 ? '1 morceau' : `${chunks} morceaux`;
  return `${wordLabel} — ${chunkLabel}`;
}

function pageLabel(source: FileSource, count: number): string {
  const unit = source === 'pdf' ? 'page' : 'diapositive';
  return `${count} ${unit}${count > 1 ? 's' : ''}`;
}

interface FilePanelProps {
  source: FileSource;
  file: SourceFileState;
  onPick: () => void;
}

/** Choix du fichier et son état : lecture en cours, prêt (pages, mots, morceaux) ou refusé. */
function FilePanel({ source, file, onPick }: FilePanelProps) {
  const label = source === 'pdf' ? 'un PDF' : 'un PowerPoint (.pptx)';
  return (
    <View style={styles.group}>
      <Button
        title={file.status === 'ready' ? 'Changer de fichier' : `Choisir ${label}`}
        variant="outline"
        icon="import"
        loading={file.status === 'reading'}
        onPress={onPick}
      />
      {file.status === 'reading' ? (
        <AppText accessibilityLiveRegion="polite">Lecture du fichier « {file.name} »…</AppText>
      ) : null}
      {file.status === 'ready' ? (
        <View accessible>
          <AppText variant="headline" selectable>
            {file.name}
          </AppText>
          <AppText tone="secondary">
            {pageLabel(source, file.extracted.pageCount)} — {sizeSummary(file.extracted.text)}
          </AppText>
        </View>
      ) : null}
      {file.status === 'error' ? (
        <AppText selectable accessibilityRole="alert">
          {file.message}
        </AppText>
      ) : null}
    </View>
  );
}

interface TextPanelProps {
  text: string;
  onChangeText: (text: string) => void;
  onFileTitle: (title: string) => void;
}

function TextPanel({ text, onChangeText, onFileTitle }: TextPanelProps) {
  const deferredText = useDeferredValue(text);
  const [fileError, setFileError] = useState<string | null>(null);

  const pickFile = async () => {
    setFileError(null);
    try {
      const picked = await pickTextFile();
      if (!picked) return;
      onChangeText(picked.text);
      onFileTitle(titleFromFileName(picked.name));
    } catch (error) {
      setFileError(error instanceof TextFileError ? error.message : 'Impossible d’ouvrir le sélecteur de fichiers.');
    }
  };

  return (
    <View style={styles.group}>
      <Button title="Choisir un fichier .txt ou .md" variant="outline" icon="import" onPress={pickFile} />
      {fileError ? (
        <AppText selectable accessibilityRole="alert">
          {fileError}
        </AppText>
      ) : null}
      <LabeledInput
        label="Texte à importer"
        nativeID="import-text-label"
        value={text}
        onChangeText={onChangeText}
        placeholder="Colle ton texte ici…"
        multiline
        caption={text.trim() ? sizeSummary(deferredText) : undefined}
      />
    </View>
  );
}

/** Ce qui partira à l'analyse, ou `null` tant que la source n'est pas prête. */
function requestFor(
  source: Source,
  text: string,
  textTitle: string,
  file: SourceFileState,
  granularity: Granularity,
): ImportRequest | null {
  if (source === 'text') {
    return text.trim() ? { text, granularity, sourceType: 'text', fallbackTitle: textTitle } : null;
  }
  if (file.status !== 'ready' || !file.extracted.text.trim()) return null;
  return {
    text: file.extracted.text,
    granularity,
    sourceType: file.extracted.sourceType,
    fallbackTitle: titleFromUploadName(file.name),
  };
}

export function ImportScreen() {
  const [source, setSource] = useState<Source>('pdf');
  const [text, setText] = useState('');
  const [textTitle, setTextTitle] = useState('');
  const [granularity, setGranularity] = useState<Granularity>(() => getSettings(getDb()).defaultGranularity);
  const sourceFile = useSourceFile(extract);
  const { clear: clearFile } = sourceFile;

  const onDone = useCallback(
    (documentId: number) => {
      setText('');
      setTextTitle('');
      clearFile();
      router.push({ pathname: '/document/[id]', params: { id: String(documentId) } });
    },
    [clearFile],
  );
  const { state, start, retry, confirm, cancel } = useImport(getDb(), services, { onDone });

  const changeSource = (next: Source) => {
    if (next !== source) clearFile();
    setSource(next);
  };
  const request = requestFor(source, text, textTitle, sourceFile.state, granularity);

  if (state.status === 'confirm') {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <ScreenHeader title="Importer" />
        <ImportConfirm proposal={state.proposal} saveError={state.saveError} onConfirm={confirm} onCancel={cancel} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <ScreenHeader title="Importer" />
      {state.status === 'idle' ? (
        <>
          <AppText tone="secondary">
            Carl lit le document en entier, le découpe en parties et pose des questions à la fin de chacune, en
            s’appuyant sur les notions que la suite réutilise.
          </AppText>
          <ChoiceGroup label="Source" options={SOURCE_OPTIONS} value={source} onChange={changeSource} />
          {source === 'text' ? (
            <TextPanel text={text} onChangeText={setText} onFileTitle={setTextTitle} />
          ) : (
            <FilePanel source={source} file={sourceFile.state} onPick={() => void sourceFile.pick(source)} />
          )}
          <ChoiceGroup label="Questions" options={GRANULARITY_OPTIONS} value={granularity} onChange={setGranularity} />
          <Button
            title="Créer les questions"
            size="lg"
            icon="check"
            disabled={request === null}
            onPress={() => {
              if (request) start(request);
            }}
          />
        </>
      ) : (
        <ImportProgress state={state} onCancel={cancel} onRetry={retry} />
      )}
    </ScrollView>
  );
}
