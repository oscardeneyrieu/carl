import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';

import { AppText, TopicChip } from '@/components/ui';
import type { GraphLayout, LaidDocument, LaidTopic } from '@/lib/graph-layout';
import { layout as layoutTokens, spacing } from '@/theme';

import type { ViewportValues } from './graph-canvas-props';

/** Largeur réservée au titre sous un neurone. */
const TITLE_WIDTH = 120;
const TITLE_GAP = spacing.xs;
/** Le nom du sujet se pose au-dessus de sa membrane, comme le titre de l'amas. */
const TOPIC_LABEL_HEIGHT = 40;
const TOPIC_LABEL_WIDTH = 220;
const HIT_SIZE = layoutTokens.minTouchTarget;
/**
 * Zoom sémantique : en vue d'ensemble, seuls les noms des sujets s'affichent ; les titres des
 * documents apparaissent en zoomant (entre ces deux échelles), toujours à la même taille de texte.
 */
const TITLES_HIDDEN_BELOW = 0.55;
const TITLES_SHOWN_FROM = 0.75;

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill },
  anchor: { position: 'absolute', left: 0, top: 0 },
  hit: { width: HIT_SIZE, height: HIT_SIZE, borderRadius: HIT_SIZE / 2 },
  title: { width: TITLE_WIDTH, textAlign: 'center' },
  topic: { width: TOPIC_LABEL_WIDTH, alignItems: 'center' },
});

export interface GraphLabelsProps {
  layout: GraphLayout;
  viewport: ViewportValues;
  onOpenDocument: (id: number) => void;
  onOpenTopic: (id: number) => void;
}

/** Ce que lit le lecteur d'écran pour un neurone (la couleur seule ne dit rien). */
export function documentAccessibilityLabel(document: LaidDocument): string {
  const questions = document.questionCount === 1 ? '1 question' : `${document.questionCount} questions`;
  const due = document.dueCount > 0 ? `, ${document.dueCount} à réviser` : '';
  return `${document.title}, ${questions}, ${Math.round(document.mastery * 100)} % maîtrisées${due}`;
}

interface LabelProps<T> {
  item: T;
  viewport: ViewportValues;
  onOpen: (id: number) => void;
}

/** Zone à toucher d'un neurone : au moins 48 pt, et au moins le neurone tel qu'il est affiché. */
const NeuronTarget = memo(function NeuronTarget({ item, viewport, onOpen }: LabelProps<LaidDocument>) {
  const style = useAnimatedStyle(() => {
    const scale = viewport.scale.get();
    return {
      transform: [
        { translateX: viewport.x.get() + item.x * scale - HIT_SIZE / 2 },
        { translateY: viewport.y.get() + item.y * scale - HIT_SIZE / 2 },
        { scale: Math.max(1, (2 * item.r * scale) / HIT_SIZE) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.anchor, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={documentAccessibilityLabel(item)}
        accessibilityHint="Ouvre la lecture du document."
        onPress={() => {
          Haptics.selectionAsync().catch(() => undefined);
          onOpen(item.id);
        }}
        style={styles.hit}
      />
    </Animated.View>
  );
});

/** Titre sous un neurone : taille de texte fixe, visible seulement quand on a assez zoomé. */
interface NeuronTitleProps {
  item: LaidDocument;
  viewport: ViewportValues;
  /** Calculée une fois pour tous les titres. */
  opacity: SharedValue<number>;
}

const NeuronTitle = memo(function NeuronTitle({ item, viewport, opacity }: NeuronTitleProps) {
  const style = useAnimatedStyle(() => {
    const scale = viewport.scale.get();
    const visible = opacity.get();
    // Titres invisibles : on ne les déplace pas, pour alléger chaque image du zoom.
    if (visible === 0) return { opacity: 0 };
    return {
      opacity: visible,
      transform: [
        { translateX: viewport.x.get() + item.x * scale - TITLE_WIDTH / 2 },
        { translateY: viewport.y.get() + (item.y + item.r) * scale + TITLE_GAP },
      ],
    };
  });
  return (
    <Animated.View style={[styles.anchor, style]} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <AppText variant="caption" numberOfLines={2} style={styles.title} accessibilityElementsHidden>
        {item.title}
      </AppText>
    </Animated.View>
  );
});

const TopicLabel = memo(function TopicLabel({ item, viewport, onOpen }: LabelProps<LaidTopic>) {
  const style = useAnimatedStyle(() => {
    const scale = viewport.scale.get();
    return {
      transform: [
        { translateX: viewport.x.get() + item.x * scale - TOPIC_LABEL_WIDTH / 2 },
        { translateY: viewport.y.get() + (item.y - item.membrane) * scale - TOPIC_LABEL_HEIGHT / 2 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.anchor, styles.topic, style]} pointerEvents="box-none">
      <TopicChip name={item.name} pattern={item.pattern} onPress={() => onOpen(item.id)} />
    </Animated.View>
  );
});

/**
 * Calque posé sur le dessin Skia : noms des sujets, titres et zones à toucher des documents.
 * Chaque élément suit le cadrage en direct ; le texte garde sa taille quel que soit le zoom.
 */
export function GraphLabels({ layout, viewport, onOpenDocument, onOpenTopic }: GraphLabelsProps) {
  const titleOpacity = useDerivedValue(() =>
    interpolate(viewport.scale.get(), [TITLES_HIDDEN_BELOW, TITLES_SHOWN_FROM], [0, 1], Extrapolation.CLAMP),
  );
  return (
    <Animated.View style={styles.layer} pointerEvents="box-none">
      {layout.documents.map((document) => (
        <NeuronTitle key={`title-${document.id}`} item={document} viewport={viewport} opacity={titleOpacity} />
      ))}
      {layout.documents.map((document) => (
        <NeuronTarget key={`target-${document.id}`} item={document} viewport={viewport} onOpen={onOpenDocument} />
      ))}
      {layout.topics.map((topic) => (
        <TopicLabel key={topic.id} item={topic} viewport={viewport} onOpen={onOpenTopic} />
      ))}
    </Animated.View>
  );
}
