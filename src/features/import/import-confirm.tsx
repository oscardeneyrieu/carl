import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { spacing } from '@/theme';

import { LabeledInput } from './labeled-input';
import type { ImportChoice, ImportProposal } from './use-import';

const styles = StyleSheet.create({
  root: { gap: spacing.xl },
  group: { gap: spacing.sm },
  options: { gap: spacing.sm },
  actions: { gap: spacing.md },
});

interface ImportConfirmProps {
  proposal: ImportProposal;
  saveError?: string;
  onConfirm: (choice: ImportChoice) => void;
  onCancel: () => void;
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');
}

/** Fin de l'import : le titre et le sujet proposés par l'analyse, à garder ou corriger. */
export function ImportConfirm({ proposal, saveError, onConfirm, onCancel }: ImportConfirmProps) {
  // L'écran de progression vient d'être remplacé : le lecteur d'écran l'apprend ici.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility('Questions prêtes : vérifie le titre et le sujet, puis enregistre.');
  }, []);

  const [title, setTitle] = useState(proposal.title);
  const [topicName, setTopicName] = useState(proposal.topicName);
  const [related, setRelated] = useState<readonly string[]>(proposal.relatedTopics);

  const isNewTopic = !proposal.existingTopics.some((name) => sameName(name, topicName));
  const linkable = proposal.existingTopics.filter((name) => !sameName(name, topicName));
  const toggleRelated = (name: string) =>
    setRelated((current) => (current.includes(name) ? current.filter((item) => item !== name) : [...current, name]));

  const save = () =>
    onConfirm({
      title,
      topicName,
      relatedTopics: related.filter((name) => linkable.includes(name)),
    });

  return (
    <View style={styles.root}>
      <AppText variant="headline" accessibilityRole="header">
        Questions prêtes
      </AppText>
      <LabeledInput label="Titre" nativeID="confirm-title" value={title} onChangeText={setTitle} returnKeyType="next" />

      <View style={styles.group}>
        <LabeledInput
          label="Sujet"
          nativeID="confirm-topic"
          value={topicName}
          onChangeText={setTopicName}
          placeholder="Ex. Biologie"
          caption={topicName.trim() ? (isNewTopic ? 'Nouveau sujet, créé à l’enregistrement.' : 'Sujet existant.') : undefined}
        />
        {proposal.existingTopics.length > 0 ? (
          <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Sujets existants">
            {proposal.existingTopics.map((name) => (
              <Button
                key={name}
                title={name}
                variant="outline"
                accessibilityRole="radio"
                selected={sameName(name, topicName)}
                onPress={() => setTopicName(name)}
              />
            ))}
          </View>
        ) : null}
      </View>

      {linkable.length > 0 ? (
        <View style={styles.group}>
          <AppText variant="headline" accessibilityRole="header">
            Sujets liés
          </AppText>
          <AppText tone="secondary">Coche les sujets qui parlent de la même chose.</AppText>
          <View style={styles.options}>
            {linkable.map((name) => (
              <Button
                key={name}
                title={name}
                variant="outline"
                accessibilityRole="checkbox"
                selected={related.includes(name)}
                onPress={() => toggleRelated(name)}
              />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.actions}>
        {saveError ? (
          <AppText selectable accessibilityRole="alert">
            {saveError}
          </AppText>
        ) : null}
        <Button title="Enregistrer le document" size="lg" icon="check" onPress={save} />
        <Button title="Annuler l’import" variant="outline" icon="close" onPress={onCancel} />
      </View>
    </View>
  );
}
