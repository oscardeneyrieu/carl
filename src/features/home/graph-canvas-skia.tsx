import { Canvas, Circle, Group, Path, RadialGradient, Skia, vec, type SkPath } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { dendriteKey, NUCLEUS_RADIUS, type Curve, type GraphLayout, type LaidDocument } from '@/lib/graph-layout';
import { useTheme, type SemanticColors } from '@/theme';

import type { GraphCanvasProps } from './graph-canvas-props';

/** Longueur visible d'un influx, en part du trajet. */
const PULSE_LENGTH = 0.18;
/** Décalage d'un trajet à l'autre : les influx ne partent pas tous ensemble. */
const PULSE_PHASE = 0.37;
const DUE_HALO_GAP = 5;
const DUE_HALO_WIDTH = 3;
/** Opacité du violet d'un neurone sans question maîtrisée ; plein quand tout est maîtrisé. */
const MIN_MASTERY_OPACITY = 0.18;
/** Noyau d'un neurone : part de son rayon. */
const NEURON_CORE = 0.26;
/** La membrane d'un sujet est pleine au centre et se fond dans le fond à son bord. */
const MEMBRANE_STOPS = [0, 0.6, 1];

const styles = StyleSheet.create({ canvas: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } });

function curvePath(curve: Curve): SkPath {
  return Skia.PathBuilder.Make()
    .moveTo(curve.from.x, curve.from.y)
    .quadTo(curve.control.x, curve.control.y, curve.to.x, curve.to.y)
    .detach();
}

interface PulseProps {
  path: SkPath;
  progress: SharedValue<number>;
  phase: number;
  color: string;
  width: number;
}

/** Influx : un court segment lumineux qui parcourt le trajet, en boucle. */
function Pulse({ path, progress, phase, color, width }: PulseProps) {
  const end = useDerivedValue(() => (progress.get() + phase) % 1);
  const start = useDerivedValue(() => Math.max(0, end.get() - PULSE_LENGTH));
  return (
    <Path path={path} style="stroke" strokeWidth={width} strokeCap="round" color={color} start={start} end={end} />
  );
}

/** Dessiné dans le Canvas : le contexte React (thème) n'y passe pas, les couleurs arrivent en props. */
function Neuron({ document, colors }: { document: LaidDocument; colors: SemanticColors }) {
  const { x, y, r } = document;
  return (
    <Group>
      {document.dueCount > 0 ? (
        <Circle
          cx={x}
          cy={y}
          r={r + DUE_HALO_GAP}
          style="stroke"
          strokeWidth={DUE_HALO_WIDTH}
          color={colors.highlight}
        />
      ) : null}
      <Circle cx={x} cy={y} r={r} color={colors.background} />
      <Circle
        cx={x}
        cy={y}
        r={r}
        color={colors.accent}
        opacity={MIN_MASTERY_OPACITY + (1 - MIN_MASTERY_OPACITY) * document.mastery}
      />
      <Circle cx={x} cy={y} r={r} style="stroke" strokeWidth={2} color={colors.text} />
      <Circle cx={x} cy={y} r={r * NEURON_CORE} color={colors.text} />
    </Group>
  );
}

/**
 * Le réseau dessiné par Skia : membranes des sujets, dendrites, axones et neurones.
 * Les influx parcourent les axones (violet) et les dendrites des documents à réviser (vert).
 */
export function GraphCanvas({ layout, viewport, pulse, opacity, animate }: GraphCanvasProps) {
  const { colors } = useTheme();
  const transform = useDerivedValue(() => [
    { translateX: viewport.x.get() },
    { translateY: viewport.y.get() },
    { scale: viewport.scale.get() },
  ]);
  const paths = usePaths(layout);
  const dueDendrites = useMemo(
    () => new Set(layout.documents.filter((d) => d.dueCount > 0).map((d) => dendriteKey(d.id))),
    [layout.documents],
  );

  return (
    <Canvas style={styles.canvas} pointerEvents="none">
      <Group transform={transform} opacity={opacity}>
        {layout.topics.map((topic) => (
          <Circle key={`membrane-${topic.id}`} cx={topic.x} cy={topic.y} r={topic.membrane}>
            <RadialGradient
              c={vec(topic.x, topic.y)}
              r={topic.membrane}
              colors={[colors.sunken, colors.sunken, colors.background]}
              positions={MEMBRANE_STOPS}
            />
          </Circle>
        ))}
        {layout.axons.map((axon, i) => (
          <Group key={axon.key}>
            <Path path={paths.axons[i]} style="stroke" strokeWidth={2} strokeCap="round" color={colors.text} />
            {animate ? (
              <Pulse path={paths.axons[i]} progress={pulse} phase={i * PULSE_PHASE} color={colors.accent} width={5} />
            ) : null}
          </Group>
        ))}
        <Path path={paths.spines} style="stroke" strokeWidth={1.5} strokeCap="round" color={colors.lineStrong} />
        {layout.dendrites.map((dendrite, i) => (
          <Path
            key={dendrite.key}
            path={paths.dendrites[i]}
            style="stroke"
            strokeWidth={2}
            strokeCap="round"
            color={colors.lineStrong}
          />
        ))}
        {animate
          ? layout.dendrites.map((dendrite, i) =>
              dueDendrites.has(dendrite.key) ? (
                <Pulse
                  key={`pulse-${dendrite.key}`}
                  path={paths.dendrites[i]}
                  progress={pulse}
                  phase={i * PULSE_PHASE}
                  color={colors.highlight}
                  width={4}
                />
              ) : null,
            )
          : null}
        {layout.topics.map((topic) => (
          <Circle key={`nucleus-${topic.id}`} cx={topic.x} cy={topic.y} r={NUCLEUS_RADIUS} color={colors.text} />
        ))}
        {layout.documents.map((document) => (
          <Neuron key={document.id} document={document} colors={colors} />
        ))}
      </Group>
    </Canvas>
  );
}

/** Toutes les épines en un seul tracé : un seul dessin pour des dizaines de petits traits. */
function spinesPath(spines: readonly Curve[]): SkPath {
  const builder = Skia.PathBuilder.Make();
  for (const spine of spines) {
    builder.moveTo(spine.from.x, spine.from.y).quadTo(spine.control.x, spine.control.y, spine.to.x, spine.to.y);
  }
  return builder.detach();
}

function usePaths(layout: GraphLayout): { axons: SkPath[]; dendrites: SkPath[]; spines: SkPath } {
  return useMemo(
    () => ({
      axons: layout.axons.map(curvePath),
      dendrites: layout.dendrites.map(curvePath),
      spines: spinesPath(layout.spines),
    }),
    [layout.axons, layout.dendrites, layout.spines],
  );
}
