import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { TopicGraph } from '@/db/repositories';
import { layoutGraph, type GraphLayout } from '@/lib/graph-layout';
import { fitViewport, MIN_SCALE, zoomAround, type Frame } from '@/lib/graph-viewport';
import { IconButton } from '@/components/ui';
import { durations, easings, layout, spacing } from '@/theme';

import { GraphCanvas } from './graph-canvas';
import type { ViewportValues } from './graph-canvas-props';
import { GraphLabels } from './graph-labels';

const REVEAL = { duration: durations.graphReveal, easing: easings.out, reduceMotion: ReduceMotion.System };

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  /** En bas, de part et d'autre : recentrer à gauche, verrouiller à droite. */
  recenter: { position: 'absolute', left: layout.screenPadding - spacing.md, bottom: spacing.lg },
  lock: { position: 'absolute', right: layout.screenPadding - spacing.md, bottom: spacing.lg },
});

export interface SynapseGraphProps {
  graph: TopicGraph;
  /** Place prise en haut et en bas par les commandes posées sur le graphe. */
  insets: { top: number; bottom: number };
  onOpenDocument: (id: number) => void;
  onOpenTopic: (id: number) => void;
  /** Verrouillé : le graphe ne bouge plus et laisse le glissement entre sections. */
  locked?: boolean;
  /** Affiche le bouton de verrou ; sans lui, pas de bouton. */
  onToggleLock?: () => void;
}

function useViewport(): ViewportValues {
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  return useMemo(() => ({ scale, x, y }), [scale, x, y]);
}

/** Influx en boucle, arrêtés quand « Réduire les animations » est actif. */
function usePulse(animate: boolean) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!animate) return undefined;
    pulse.set(0);
    pulse.set(withRepeat(withTiming(1, { duration: durations.synapsePulse, easing: Easing.linear }), -1));
    return () => cancelAnimation(pulse);
  }, [animate, pulse]);
  return pulse;
}

/**
 * Disposition recalculée seulement quand le contenu du graphe change : chaque retour sur l'Accueil
 * relit la base et donne un nouvel objet, mais souvent identique. Isolé dans ce hook pour que le
 * reste de l'écran reste optimisé par le React Compiler.
 */
function useLaidOut(graph: TopicGraph): { laidOut: GraphLayout; structureKey: string } {
  const graphKey = JSON.stringify(graph);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- la clé résume tout le graphe
  const laidOut = useMemo(() => layoutGraph(graph), [graphKey]);
  // Ce qui déplace les neurones ; les statistiques (à réviser, maîtrise) ne changent que leur aspect.
  const structureKey = JSON.stringify([
    graph.topics.map((topic) => [topic.id, topic.documents.map((d) => [d.id, d.questionCount])]),
    graph.links,
  ]);
  return { laidOut, structureKey };
}

/**
 * Le réseau des sujets : deux doigts pour zoomer, un doigt pour déplacer, double appui pour
 * recentrer. Verrouillé, il reste immobile (les neurones restent cliquables) et le doigt passe
 * d'une section à l'autre. Le cadrage n'est remis à zéro que si le réseau change de forme ou l'écran de taille.
 */
export function SynapseGraph({
  graph,
  insets,
  onOpenDocument,
  onOpenTopic,
  locked = false,
  onToggleLock,
}: SynapseGraphProps) {
  const { laidOut, structureKey } = useLaidOut(graph);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const viewport = useViewport();
  const reduceMotion = useReducedMotion();
  const pulse = usePulse(!reduceMotion);
  const opacity = useSharedValue(0);

  const home = useMemo(() => {
    if (!size) return null;
    const frame: Frame = { width: size.width, height: size.height, top: insets.top, bottom: insets.bottom };
    return fitViewport(laidOut.bounds, frame);
  }, [laidOut.bounds, size, insets.top, insets.bottom]);

  // Un nouveau bilan après une révision ne doit ni recadrer ni refaire apparaître le graphe.
  const fittedKey = useRef<string | null>(null);
  const fitKey = size ? `${structureKey}@${size.width}x${size.height}` : null;
  useEffect(() => {
    if (!home || fitKey === null || fittedKey.current === fitKey) return;
    fittedKey.current = fitKey;
    viewport.scale.set(home.scale);
    viewport.x.set(home.x);
    viewport.y.set(home.y);
    opacity.set(0);
    opacity.set(withTiming(1, REVEAL));
  }, [home, fitKey, viewport, opacity]);
  /** On peut toujours dézoomer jusqu'à voir tout le réseau, même très grand. */
  const minScale = Math.min(MIN_SCALE, home?.scale ?? MIN_SCALE);

  const recenter = () => {
    if (!home) return;
    viewport.scale.set(withTiming(home.scale, REVEAL));
    viewport.x.set(withTiming(home.x, REVEAL));
    viewport.y.set(withTiming(home.y, REVEAL));
  };

  const lastPan = useSharedValue({ x: 0, y: 0 });
  const lastPinch = useSharedValue(1);

  const pan = Gesture.Pan()
    .enabled(!locked)
    .averageTouches(true)
    .onStart(() => {
      lastPan.set({ x: 0, y: 0 });
    })
    .onUpdate((event) => {
      const previous = lastPan.get();
      viewport.x.set(viewport.x.get() + event.translationX - previous.x);
      viewport.y.set(viewport.y.get() + event.translationY - previous.y);
      lastPan.set({ x: event.translationX, y: event.translationY });
    });

  const pinch = Gesture.Pinch()
    .enabled(!locked)
    .onStart(() => {
      lastPinch.set(1);
    })
    .onUpdate((event) => {
      const factor = event.scale / lastPinch.get();
      lastPinch.set(event.scale);
      const next = zoomAround(
        { scale: viewport.scale.get(), x: viewport.x.get(), y: viewport.y.get() },
        factor,
        event.focalX,
        event.focalY,
        minScale,
      );
      viewport.scale.set(next.scale);
      viewport.x.set(next.x);
      viewport.y.set(next.y);
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .enabled(!locked)
    .onEnd((_event, success) => {
      if (!success || !home) return;
      viewport.scale.set(withTiming(home.scale, REVEAL));
      viewport.x.set(withTiming(home.x, REVEAL));
      viewport.y.set(withTiming(home.y, REVEAL));
    });

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((current) => (current?.width === width && current.height === height ? current : { width, height }));
  };

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, pinch, doubleTap)}>
      <View style={styles.fill} onLayout={onLayout} collapsable={false} testID="synapse-graph">
        {size ? (
          <>
            <GraphCanvas layout={laidOut} viewport={viewport} pulse={pulse} opacity={opacity} animate={!reduceMotion} />
            <GraphLabels
              layout={laidOut}
              width={size.width}
              viewport={viewport}
              onOpenDocument={onOpenDocument}
              onOpenTopic={onOpenTopic}
            />
          </>
        ) : null}
        <View style={styles.recenter}>
          <IconButton icon="focus" label="Recentrer le graphe" onPress={recenter} />
        </View>
        {onToggleLock ? (
          <View style={styles.lock}>
            <IconButton
              icon={locked ? 'lock' : 'unlock'}
              label={locked ? 'Déverrouiller le graphe' : 'Verrouiller le graphe'}
              active={locked}
              onPress={onToggleLock}
            />
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
}
