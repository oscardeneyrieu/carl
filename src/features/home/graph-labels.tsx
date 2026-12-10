import * as Haptics from 'expo-haptics';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Extrapolation,
  ReduceMotion,
  interpolate,
  useAnimatedStyle,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { AppText, TopicChip } from '@/components/ui';
import type { GraphLayout, LaidDocument, LaidTopic } from '@/lib/graph-layout';
import { MAX_SCALE } from '@/lib/graph-viewport';
import { clampLabelLeft, revealScales, type LabelBox } from '@/lib/label-collision';
import { durations, layout as layoutTokens, spacing } from '@/theme';

import type { ViewportValues } from './graph-canvas-props';

/** Largeur réservée au titre sous un neurone. */
const TITLE_WIDTH = 120;
const TITLE_GAP = spacing.xs;
/** Au zoom maximal, tous les noms s'affichent, même s'ils se touchent encore : aucun sujet ne reste introuvable. */
const MAX_REVEAL = MAX_SCALE;
/** Marge gardée entre un nom de sujet et le bord de l'écran. */
const EDGE_MARGIN = spacing.sm;
const HIT_SIZE = layoutTokens.minTouchTarget;
/**
 * Zoom sémantique : en vue d'ensemble, seuls les noms des sujets s'affichent ; les titres des
 * documents apparaissent en zoomant (entre ces deux échelles), toujours à la même taille de texte.
 */
const TITLES_HIDDEN_BELOW = 0.55;
const TITLES_SHOWN_FROM = 0.75;
/** Un nom de sujet masqué apparaît en fondu court dès qu'il s'écarte de ses voisins (jamais à moitié). */
const TOPIC_FADE = { duration: durations.fade, reduceMotion: ReduceMotion.System };
/** Taille d'une étiquette pas encore mesurée : pastille de 36 pt, environ 8 pt par lettre. */
const CHIP_HEIGHT_ESTIMATE = 36;
const CHIP_BASE_WIDTH = 46;
const CHIP_CHAR_WIDTH = 8;
/** Position d'une étiquette masquée : hors de l'écran, pour qu'on ne la touche pas. */
const OFFSCREEN = -10000;

interface Size {
  width: number;
  height: number;
}

function estimatedSize(name: string): Size {
  return { width: CHIP_BASE_WIDTH + name.length * CHIP_CHAR_WIDTH, height: CHIP_HEIGHT_ESTIMATE };
}

/** Boîtes des noms de sujets, ancrées au-dessus des membranes ; le plus gros sujet passe devant. */
export function topicLabelBoxes(topics: readonly LaidTopic[], sizes: Readonly<Record<number, Size>>): LabelBox[] {
  return topics.map((topic) => ({
    id: topic.id,
    x: topic.x,
    y: topic.y - topic.membrane,
    ...(sizes[topic.id] ?? estimatedSize(topic.name)),
    priority: topic.documentCount,
  }));
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill },
  anchor: { position: 'absolute', left: 0, top: 0 },
  hit: { width: HIT_SIZE, height: HIT_SIZE, borderRadius: HIT_SIZE / 2 },
  title: { width: TITLE_WIDTH, textAlign: 'center' },
});

export interface GraphLabelsProps {
  layout: GraphLayout;
  /** Largeur du graphe à l'écran : les noms de sujets n'en débordent pas. */
  width: number;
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

interface TopicLabelProps extends LabelProps<LaidTopic> {
  /** Échelle à partir de laquelle le nom ne recouvre plus un sujet plus important. */
  reveal: number;
  /** Taille de la pastille à l'écran (mesurée, sinon estimée). */
  labelWidth: number;
  labelHeight: number;
  frameWidth: number;
  onMeasure: (id: number, size: Size) => void;
}

/**
 * Nom d'un sujet, au-dessus de sa membrane. S'il recouvrirait un sujet plus gros, il reste masqué
 * jusqu'à ce que le zoom les écarte.
 */
const TopicLabel = memo(function TopicLabel({
  item,
  viewport,
  onOpen,
  reveal,
  labelWidth,
  labelHeight,
  frameWidth,
  onMeasure,
}: TopicLabelProps) {
  const opacity = useSharedValue(0);
  // Le fondu ne repart qu'au passage du seuil, dans un sens comme dans l'autre.
  useAnimatedReaction(
    () => viewport.scale.get() >= reveal,
    (shown, previous) => {
      if (shown !== previous) opacity.set(withTiming(shown ? 1 : 0, TOPIC_FADE));
    },
  );
  const style = useAnimatedStyle(() => {
    const visible = opacity.get();
    // Masqué : hors de l'écran, pour qu'on ne touche pas un nom invisible.
    if (visible === 0) return { opacity: 0, transform: [{ translateX: OFFSCREEN }, { translateY: OFFSCREEN }] };
    const scale = viewport.scale.get();
    return {
      opacity: visible,
      transform: [
        { translateX: clampLabelLeft(viewport.x.get() + item.x * scale, labelWidth, frameWidth, EDGE_MARGIN) },
        { translateY: viewport.y.get() + (item.y - item.membrane) * scale - labelHeight / 2 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.anchor, style]} pointerEvents="box-none">
      <View
        onLayout={(event: LayoutChangeEvent) => {
          const { width, height } = event.nativeEvent.layout;
          onMeasure(item.id, { width, height });
        }}
      >
        <TopicChip name={item.name} pattern={item.pattern} onPress={() => onOpen(item.id)} />
      </View>
    </Animated.View>
  );
});

/**
 * Calque posé sur le dessin Skia : noms des sujets, titres et zones à toucher des documents.
 * Chaque élément suit le cadrage en direct ; le texte garde sa taille quel que soit le zoom.
 */
export function GraphLabels({ layout, width, viewport, onOpenDocument, onOpenTopic }: GraphLabelsProps) {
  const [sizes, setSizes] = useState<Record<number, Size>>({});
  const reveals = useMemo(() => revealScales(topicLabelBoxes(layout.topics, sizes)), [layout.topics, sizes]);
  const measure = (id: number, size: Size) => {
    setSizes((current) => {
      const known = current[id];
      if (known && known.width === size.width && known.height === size.height) return current;
      return { ...current, [id]: size };
    });
  };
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
        <TopicLabel
          key={topic.id}
          item={topic}
          viewport={viewport}
          onOpen={onOpenTopic}
          reveal={Math.min(reveals.get(topic.id) ?? 0, MAX_REVEAL)}
          labelWidth={(sizes[topic.id] ?? estimatedSize(topic.name)).width}
          labelHeight={(sizes[topic.id] ?? estimatedSize(topic.name)).height}
          frameWidth={width}
          onMeasure={measure}
        />
      ))}
    </Animated.View>
  );
}
