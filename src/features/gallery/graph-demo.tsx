import { StyleSheet, View } from 'react-native';

import type { GraphDocument, TopicGraph } from '@/db/repositories';
import { SynapseGraph } from '@/features/home/synapse-graph';
import { borders, createThemedStyles, radius } from '@/theme';

const DEMO_HEIGHT = 560;
const DEMO_INSETS = { top: 0, bottom: 0 };

function doc(id: number, title: string, questionCount: number, masteredCount: number, dueCount = 0): GraphDocument {
  return { id, title, questionCount, masteredCount, dueCount };
}

/** Un réseau d'exemple : quatre sujets, des documents plus ou moins maîtrisés, deux à réviser. */
const DEMO_GRAPH: TopicGraph = {
  topics: [
    {
      id: 1,
      name: 'Mémoire',
      pattern: 'solid',
      documents: [
        doc(1, 'Courbe de l’oubli', 12, 10),
        doc(2, 'Répétition espacée', 18, 6, 3),
        doc(3, 'Effet de test', 6, 1),
      ],
    },
    {
      id: 2,
      name: 'Sommeil',
      pattern: 'hatch',
      documents: [doc(4, 'Cycles du sommeil', 20, 14), doc(5, 'Rêves et consolidation', 8, 2)],
    },
    {
      id: 3,
      name: 'Neurones',
      pattern: 'dots',
      documents: [
        doc(6, 'Synapse chimique', 25, 5, 4),
        doc(7, 'Potentiel d’action', 10, 9),
        doc(8, 'Plasticité', 4, 0),
        doc(9, 'Neurotransmetteurs', 14, 3),
      ],
    },
    { id: 4, name: 'Monnaie', pattern: 'crosshatch', documents: [doc(10, 'Histoire du crédit', 9, 4)] },
  ],
  links: [
    { sourceId: 1, targetId: 2 },
    { sourceId: 1, targetId: 3 },
    { sourceId: 2, targetId: 3 },
  ],
  dueTotal: 7,
};

const styles = StyleSheet.create({
  frame: { height: DEMO_HEIGHT, borderWidth: borders.rule, borderRadius: radius.md, overflow: 'hidden' },
});

const useFrameStyles = createThemedStyles((c) => ({ frame: { borderColor: c.text, backgroundColor: c.background } }));

const ignore = () => undefined;

/** Le graphe d'accueil avec des données d'exemple, pour juger le rendu sans rien importer. */
export function GraphDemo() {
  const frameStyles = useFrameStyles();
  return (
    <View style={[styles.frame, frameStyles.frame]}>
      <SynapseGraph graph={DEMO_GRAPH} insets={DEMO_INSETS} onOpenDocument={ignore} onOpenTopic={ignore} />
    </View>
  );
}
