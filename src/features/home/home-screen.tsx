import { router } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { EmptyState, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import { getTopicGraph } from '@/db/repositories';
import { useFocusedQuery } from '@/db/use-focused-query';
import { layout, spacing } from '@/theme';

import { DueBadge } from './due-badge';
import { useGraphLock, useReportGraphShown } from './graph-lock';
import { SynapseGraph } from './synapse-graph';

/** Place laissée sous le graphe pour « Recentrer » et le verrou. */
const CONTROLS_ZONE = layout.minTouchTarget + spacing.lg * 2;
const GRAPH_INSETS = { top: spacing.lg, bottom: CONTROLS_ZONE };

const styles = StyleSheet.create({
  fill: { flex: 1 },
  empty: { padding: layout.screenPadding, gap: spacing.xl },
});

const openImport = () => router.navigate('/import');
const openReview = () => router.navigate('/review');
const openDocument = (id: number) => router.push({ pathname: '/document/[id]', params: { id: String(id) } });
const openTopic = (id: number) => router.push({ pathname: '/topic/[id]', params: { id: String(id) } });

/** Ce qui attend, en haut à droite ; les Réglages ont leur onglet dans la barre de menu. */
function HeaderActions({ dueTotal }: { dueTotal: number }) {
  return dueTotal > 0 ? <DueBadge count={dueTotal} onPress={openReview} /> : null;
}

/**
 * Accueil : le réseau des sujets. Chaque document est un neurone, chaque sujet un amas relié
 * aux sujets proches. En haut, ce qui attend ; en bas, « Recentrer » et le verrou : verrouillé,
 * le graphe ne bouge plus et le doigt glisse d'une section à l'autre.
 */
export function HomeScreen() {
  const read = useCallback(() => getTopicGraph(getDb(), new Date()), []);
  const { data: graph } = useFocusedQuery(read);
  const { locked, setLocked } = useGraphLock();
  const hasGraph = graph.topics.length > 0;
  useReportGraphShown(hasGraph);

  if (!hasGraph) {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.empty}>
        <ScreenHeader title="Carl" />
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
      <SynapseGraph
        graph={graph}
        insets={GRAPH_INSETS}
        onOpenDocument={openDocument}
        onOpenTopic={openTopic}
        locked={locked}
        onToggleLock={() => setLocked(!locked)}
      />
    </View>
  );
}
