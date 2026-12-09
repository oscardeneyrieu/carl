import { router } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, EmptyState, IconButton, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import { getTopicGraph } from '@/db/repositories';
import { useFocusedQuery } from '@/db/use-focused-query';
import { layout, spacing } from '@/theme';

import { DueBadge } from './due-badge';
import { SynapseGraph } from './synapse-graph';

/** Place laissée sous le graphe pour « + Importer » et « Recentrer ». */
const CONTROLS_ZONE = layout.minTouchTarget + spacing.lg * 2;
const GRAPH_INSETS = { top: spacing.lg, bottom: CONTROLS_ZONE };

const styles = StyleSheet.create({
  fill: { flex: 1 },
  empty: { padding: layout.screenPadding, gap: spacing.xl },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  importButton: { position: 'absolute', right: layout.screenPadding, bottom: spacing.lg },
});

const openImport = () => router.navigate('/import');
const openReview = () => router.navigate('/review');
const openSettings = () => router.push('/settings');
const openDocument = (id: number) => router.push({ pathname: '/document/[id]', params: { id: String(id) } });
const openTopic = (id: number) => router.push({ pathname: '/topic/[id]', params: { id: String(id) } });

function HeaderActions({ dueTotal }: { dueTotal: number }) {
  return (
    <View style={styles.headerRight}>
      {dueTotal > 0 ? <DueBadge count={dueTotal} onPress={openReview} /> : null}
      <IconButton icon="gear" label="Réglages" onPress={openSettings} />
    </View>
  );
}

/**
 * Accueil : le réseau des sujets. Chaque document est un neurone, chaque sujet un amas relié
 * aux sujets proches. En haut, ce qui attend ; en bas, « + Importer ».
 */
export function HomeScreen() {
  const read = useCallback(() => getTopicGraph(getDb(), new Date()), []);
  const { data: graph } = useFocusedQuery(read);

  if (graph.topics.length === 0) {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.empty}>
        <ScreenHeader title="Carl" right={<HeaderActions dueTotal={0} />} />
        <EmptyState
          icon="home"
          title="Ton réseau est vide"
          message="Chaque document importé devient un neurone, relié aux autres documents de son sujet."
          actionLabel="Importer un document"
          onAction={openImport}
        />
      </ScrollView>
    );
  }

  return (
    <View style={styles.fill}>
      <ScreenHeader title="Carl" right={<HeaderActions dueTotal={graph.dueTotal} />} />
      <SynapseGraph graph={graph} insets={GRAPH_INSETS} onOpenDocument={openDocument} onOpenTopic={openTopic} />
      <Button
        title="Importer"
        icon="add"
        variant="action"
        accessibilityHint="Ajoute un PDF, un PowerPoint ou un texte."
        onPress={openImport}
        style={styles.importButton}
      />
    </View>
  );
}
