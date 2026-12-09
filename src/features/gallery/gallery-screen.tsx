import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  EmptyState,
  ListItem,
  ListSection,
  ProgressBar,
  ScreenHeader,
  TopicChip,
  TopicMark,
} from '@/components/ui';
import { layout, spacing, topicPatternFor, topicPatterns, useTheme, type ThemePreference, type TopicPattern, type TypeVariant } from '@/theme';

import { GallerySection } from './gallery-section';
import { GraphDemo } from './graph-demo';
import { PaletteSwatches } from './palette-swatches';
import { QuestionDemo } from './question-demo';

const THEME_CHOICES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Système' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

const TYPE_SAMPLES: { variant: TypeVariant; text: string }[] = [
  { variant: 'display', text: '12 à réviser' },
  { variant: 'title', text: 'Mémoire et apprentissage' },
  { variant: 'question', text: 'Que mesure la courbe de l’oubli ?' },
  { variant: 'reading', text: 'En 1885, Ebbinghaus apprend des syllabes sans sens et mesure ce qu’il en reste.' },
  { variant: 'headline', text: 'Intitulé fort, Atkinson Hyperlegible' },
  { variant: 'body', text: 'Texte courant de l’interface, 17 pt.' },
  { variant: 'caption', text: 'Légende, 13 pt' },
];

const TOPIC_NAMES: Record<TopicPattern, string> = {
  solid: 'Mémoire',
  hatch: 'Monnaie',
  dots: 'Biologie',
  crosshatch: 'Droit',
  stripes: 'Musique',
  grid: 'Chimie',
  outline: 'Histoire',
};

const LOADING_DEMO_MS = 1500;

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xxxl, paddingBottom: spacing.huge },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stack: { gap: spacing.md },
  choice: { flexGrow: 1 },
});

/** Écran galerie (étape 0) : tous les composants du système, dans le mode choisi. */
export function GalleryScreen() {
  const { preference, setPreference } = useTheme();
  const [selectedTopic, setSelectedTopic] = useState(0);
  const [loading, setLoading] = useState(false);

  // Démo du chargement : le bouton redevient actif après un court délai.
  useEffect(() => {
    if (!loading) return undefined;
    const timer = setTimeout(() => setLoading(false), LOADING_DEMO_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <ScreenHeader title="Galerie" />

      <View style={styles.stack}>
        <AppText variant="subhead" tone="secondary">
          Thème
        </AppText>
        <View style={styles.row}>
          {THEME_CHOICES.map((choice) => (
            <Button
              key={choice.value}
              style={styles.choice}
              title={choice.label}
              variant={preference === choice.value ? 'primary' : 'outline'}
              selected={preference === choice.value}
              onPress={() => setPreference(choice.value)}
            />
          ))}
        </View>
      </View>

      <GallerySection title="Graphe des sujets" note="Chaque document est un neurone ; les sujets liés sont reliés par un axone.">
        <GraphDemo />
      </GallerySection>

      <GallerySection title="Palette" note="Trois couleurs et leurs transparences, rien d'autre.">
        <PaletteSwatches />
      </GallerySection>

      <GallerySection title="Typographie" note="Big Shoulders pour les titres, Literata pour lire, Atkinson pour l'interface.">
        <View style={styles.stack}>
          {TYPE_SAMPLES.map((sample) => (
            <AppText key={sample.variant} variant={sample.variant}>
              {sample.text}
            </AppText>
          ))}
        </View>
      </GallerySection>

      <GallerySection title="Boutons" note="Le cyan est réservé à l'action ; il porte toujours un texte brun.">
        <View style={styles.stack}>
          <Button title="Importer un document" icon="import" variant="primary" />
          <Button title="Réviser maintenant" icon="review" variant="action" />
          <Button title="Annuler" variant="outline" />
          <Button title="Modifier la question" variant="ghost" />
          <Button title="Indisponible" variant="primary" disabled />
          <Button
            title="Préparer les questions"
            variant="primary"
            loading={loading}
            onPress={() => setLoading(true)}
          />
        </View>
      </GallerySection>

      <GallerySection title="Progression">
        <ProgressBar done={4} total={12} label="Questions révisées" />
        <ProgressBar done={38} total={120} label="Questions acquises" />
      </GallerySection>

      <GallerySection
        title="Fiche question"
        note="Les boutons de réponse prennent exactement la place de « Voir la réponse »."
      >
        <QuestionDemo />
      </GallerySection>

      <GallerySection title="Liste">
        <ListSection>
          <ListItem
            title="Mémoire et apprentissage"
            subtitle="4 documents"
            value="38"
            leading={<TopicMark pattern={topicPatternFor(0)} size={18} />}
            onPress={() => undefined}
          />
          <ListItem
            title="Histoire de la monnaie"
            subtitle="2 documents"
            value="17"
            leading={<TopicMark pattern={topicPatternFor(1)} size={18} />}
            onPress={() => undefined}
          />
          <ListItem title="Biologie cellulaire" subtitle="1 document" value="9" leading={<TopicMark pattern={topicPatternFor(2)} size={18} />} />
        </ListSection>
      </GallerySection>

      <GallerySection title="Sujets" note="Chaque sujet a son motif ; son nom est toujours écrit.">
        <View style={styles.row}>
          {topicPatterns.map((pattern, index) => (
            <TopicChip
              key={pattern}
              name={TOPIC_NAMES[pattern]}
              pattern={pattern}
              selected={selectedTopic === index}
              onPress={() => setSelectedTopic(index)}
            />
          ))}
        </View>
      </GallerySection>

      <GallerySection title="État vide">
        <EmptyState
          icon="check"
          title="Rien à réviser aujourd'hui"
          message="Prochaine révision demain : 8 questions."
          actionLabel="Importer un document"
          onAction={() => undefined}
        />
      </GallerySection>
    </ScrollView>
  );
}
