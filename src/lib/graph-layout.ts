/**
 * Disposition du graphe d'accueil, pensé comme un réseau de neurones : chaque document est
 * un neurone relié par une dendrite au noyau de son sujet ; les sujets liés sont reliés par
 * un axone. Calcul pur et déterministe (d3-force, tirages pseudo-aléatoires à graine fixe).
 */
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';

import type { TopicGraph } from '@/db/repositories';
import type { TopicPattern } from '@/theme/topics';

export const MIN_NODE_RADIUS = 12;
export const MAX_NODE_RADIUS = 34;
/** Croissance du rayon avec la racine du nombre de questions : la surface suit le nombre. */
const RADIUS_PER_SQRT_QUESTION = 4;
/** Rayon du noyau dessiné au centre d'un sujet. */
export const NUCLEUS_RADIUS = 7;
/** Place libre autour du noyau d'un sujet. */
const NUCLEUS_CLEARANCE = 26;
/** Marge autour de chaque neurone (épines, titre en vue rapprochée). */
const LABEL_CLEARANCE = 14;
const DENDRITE_LENGTH = 34;
const AXON_LENGTH = 200;
/** Marge de la membrane d'un sujet autour de ses neurones. */
const MEMBRANE_PADDING = 18;
/** Marge du cadre autour du graphe (titres compris). */
const BOUNDS_PADDING = 40;
const TICKS = 320;
const PORTRAIT_PULL_X = 0.16;
const PORTRAIT_PULL_Y = 0.02;
const SEED = 7;
/** Écart minimal entre deux membranes : l'axone qui les relie reste visible. */
const CLUSTER_GAP = 36;
const SEPARATION_PASSES = 200;
/** Courbure des dendrites et axones (part de leur longueur), alternée d'un lien à l'autre. */
const DENDRITE_BEND = 0.22;
const AXON_BEND = 0.16;
const SPINE_COUNT = 5;
const SPINE_BEND = 0.3;
/** Une épine ne part pas trop près de la dendrite (en radians). */
const SPINE_CLEARANCE = 0.7;

export interface Point {
  x: number;
  y: number;
}

/** Courbe quadratique, déjà raccourcie aux bords des deux cercles qu'elle relie. */
export interface Curve {
  key: string;
  from: Point;
  control: Point;
  to: Point;
}

export interface LaidDocument extends Point {
  id: number;
  topicId: number;
  title: string;
  r: number;
  questionCount: number;
  /** Part des questions maîtrisées, de 0 à 1. */
  mastery: number;
  dueCount: number;
}

export interface LaidTopic extends Point {
  id: number;
  name: string;
  pattern: TopicPattern;
  /** Rayon de la membrane qui englobe les neurones du sujet. */
  membrane: number;
  documentCount: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface GraphLayout {
  documents: LaidDocument[];
  topics: LaidTopic[];
  dendrites: Curve[];
  /** Petites ramifications autour de chaque neurone (épines dendritiques), purement décoratives. */
  spines: Curve[];
  axons: Curve[];
  bounds: Bounds;
}

interface SimNode extends SimulationNodeDatum {
  key: string;
  kind: 'topic' | 'document';
  r: number;
}

interface SimLink extends SimulationLinkDatum<SimNode> {
  distance: number;
  strength: number;
}

export function nodeRadius(questionCount: number): number {
  const radius = MIN_NODE_RADIUS + RADIUS_PER_SQRT_QUESTION * Math.sqrt(Math.max(0, questionCount));
  return Math.min(MAX_NODE_RADIUS, radius);
}

/** Générateur pseudo-aléatoire (congruence linéaire) : même graine, même disposition. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

/** Courbe de `a` (rayon `ra`) à `b` (rayon `rb`), courbée de `bend` × la longueur, sur le côté gauche si positif. */
export function curveBetween(a: Point, ra: number, b: Point, rb: number, bend: number): Omit<Curve, 'key'> {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return { from: { ...a }, control: { ...a }, to: { ...b } };
  const ux = dx / length;
  const uy = dy / length;
  return {
    from: { x: a.x + ux * ra, y: a.y + uy * ra },
    // Perpendiculaire (−uy, ux) : à gauche du trajet de a vers b.
    control: { x: (a.x + b.x) / 2 - uy * bend * length, y: (a.y + b.y) / 2 + ux * bend * length },
    to: { x: b.x - ux * rb, y: b.y - uy * rb },
  };
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Point de départ : noyaux en cercle, neurones en spirale autour de leur noyau. */
function initialNodes(graph: TopicGraph): SimNode[] {
  const ring = AXON_LENGTH * 0.5 * Math.sqrt(graph.topics.length);
  return graph.topics.flatMap((topic, topicIndex) => {
    const angle = (2 * Math.PI * topicIndex) / graph.topics.length;
    const hub =
      graph.topics.length === 1 ? { x: 0, y: 0 } : { x: ring * 0.5 * Math.cos(angle), y: ring * Math.sin(angle) };
    const nucleus: SimNode = { key: `t${topic.id}`, kind: 'topic', r: NUCLEUS_CLEARANCE, ...hub };
    const neurons = topic.documents.map((document, i): SimNode => {
      const spread = NUCLEUS_CLEARANCE + DENDRITE_LENGTH + 18 * Math.sqrt(i);
      return {
        key: `d${document.id}`,
        kind: 'document',
        r: nodeRadius(document.questionCount) + LABEL_CLEARANCE,
        x: hub.x + spread * Math.cos(i * GOLDEN_ANGLE),
        y: hub.y + spread * Math.sin(i * GOLDEN_ANGLE),
      };
    });
    return [nucleus, ...neurons];
  });
}

function simulate(graph: TopicGraph): Map<string, Point> {
  const nodes = initialNodes(graph);
  const links: SimLink[] = [
    ...graph.topics.flatMap((topic) =>
      topic.documents.map((document) => ({
        source: `d${document.id}`,
        target: `t${topic.id}`,
        distance: NUCLEUS_CLEARANCE + nodeRadius(document.questionCount) + DENDRITE_LENGTH,
        strength: 0.9,
      })),
    ),
    ...graph.links.map((link) => ({
      source: `t${link.sourceId}`,
      target: `t${link.targetId}`,
      distance: AXON_LENGTH,
      strength: 0.15,
    })),
  ];

  const simulation = forceSimulation<SimNode, SimLink>(nodes)
    .randomSource(seededRandom(SEED))
    .force(
      'link',
      forceLink<SimNode, SimLink>(links)
        .id((node) => node.key)
        .distance((link) => link.distance)
        .strength((link) => link.strength),
    )
    .force(
      'charge',
      forceManyBody<SimNode>().strength((node) => (node.kind === 'topic' ? -220 : -50)),
    )
    .force('collide', forceCollide<SimNode>((node) => node.r).iterations(3))
    // Rappel plus fort à l'horizontale : le réseau s'étire en hauteur, comme l'écran du téléphone.
    .force('x', forceX<SimNode>(0).strength(PORTRAIT_PULL_X))
    .force('y', forceY<SimNode>(0).strength(PORTRAIT_PULL_Y))
    .stop();
  simulation.tick(TICKS);
  separateClusters(graph, nodes);

  return new Map(nodes.map((node) => [node.key, { x: node.x ?? 0, y: node.y ?? 0 }]));
}

interface Cluster {
  nodes: SimNode[];
  hub: SimNode;
}

function membraneOf(cluster: Cluster): number {
  const hubX = cluster.hub.x ?? 0;
  const hubY = cluster.hub.y ?? 0;
  const reach = cluster.nodes
    .filter((node) => node.kind === 'document')
    .map((node) => Math.hypot((node.x ?? 0) - hubX, (node.y ?? 0) - hubY) + node.r - LABEL_CLEARANCE);
  return Math.max(NUCLEUS_CLEARANCE, ...reach) + MEMBRANE_PADDING;
}

function shift(cluster: Cluster, dx: number, dy: number): void {
  for (const node of cluster.nodes) {
    node.x = (node.x ?? 0) + dx;
    node.y = (node.y ?? 0) + dy;
  }
}

/**
 * Après la simulation, écarte en bloc les sujets dont les membranes se chevauchent :
 * chaque amas reste entier, avec ses neurones autour de son noyau.
 */
function separateClusters(graph: TopicGraph, nodes: readonly SimNode[]): void {
  const byKey = new Map(nodes.map((node) => [node.key, node]));
  const clusters: Cluster[] = graph.topics.flatMap((topic) => {
    const hub = byKey.get(`t${topic.id}`);
    if (!hub) return [];
    const neurons = topic.documents.flatMap((document) => byKey.get(`d${document.id}`) ?? []);
    return [{ hub, nodes: [hub, ...neurons] }];
  });

  for (let pass = 0; pass < SEPARATION_PASSES; pass++) {
    let moved = false;
    const membranes = clusters.map(membraneOf);
    clusters.forEach((a, i) => {
      clusters.slice(i + 1).forEach((b, offset) => {
        const j = i + 1 + offset;
        const dx = (b.hub.x ?? 0) - (a.hub.x ?? 0);
        const dy = (b.hub.y ?? 0) - (a.hub.y ?? 0);
        const distance = Math.hypot(dx, dy);
        const overlap = membranes[i] + membranes[j] + CLUSTER_GAP - distance;
        if (overlap <= 0) return;
        // Deux noyaux au même endroit : on les sépare à l'horizontale.
        const ux = distance === 0 ? 1 : dx / distance;
        const uy = distance === 0 ? 0 : dy / distance;
        shift(a, (-ux * overlap) / 2, (-uy * overlap) / 2);
        shift(b, (ux * overlap) / 2, (uy * overlap) / 2);
        moved = true;
      });
    });
    if (!moved) return;
  }
}

function boundsOf(documents: readonly LaidDocument[], topics: readonly LaidTopic[]): Bounds {
  if (topics.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  const extents = [
    ...topics.map((t) => ({ x: t.x, y: t.y, r: t.membrane })),
    ...documents.map((d) => ({ x: d.x, y: d.y, r: d.r + LABEL_CLEARANCE })),
  ];
  return {
    minX: Math.min(...extents.map((e) => e.x - e.r)) - BOUNDS_PADDING,
    minY: Math.min(...extents.map((e) => e.y - e.r)) - BOUNDS_PADDING,
    maxX: Math.max(...extents.map((e) => e.x + e.r)) + BOUNDS_PADDING,
    maxY: Math.max(...extents.map((e) => e.y + e.r)) + BOUNDS_PADDING,
  };
}

/** Écart entre deux angles, entre 0 et π. */
function angleGap(a: number, b: number): number {
  const gap = Math.abs(a - b) % (2 * Math.PI);
  return gap > Math.PI ? 2 * Math.PI - gap : gap;
}

/**
 * Épines d'un neurone : de courts traits courbes tout autour, sauf du côté de sa dendrite.
 * Leur orientation dépend de l'identifiant du document : stable d'un affichage à l'autre.
 */
export function neuronSpines(document: Pick<LaidDocument, 'id' | 'x' | 'y' | 'r'>, dendriteAngle: number): Curve[] {
  const start = ((document.id * GOLDEN_ANGLE) % (2 * Math.PI)) + dendriteAngle;
  const length = 6 + document.r * 0.55;
  return Array.from({ length: SPINE_COUNT }, (_, k) => start + (2 * Math.PI * k) / SPINE_COUNT)
    .filter((angle) => angleGap(angle, dendriteAngle) > SPINE_CLEARANCE)
    .map((angle, k) => {
      const tip = {
        x: document.x + Math.cos(angle) * (document.r + length),
        y: document.y + Math.sin(angle) * (document.r + length),
      };
      const bend = k % 2 === 0 ? SPINE_BEND : -SPINE_BEND;
      return { key: `spine-${document.id}-${k}`, ...curveBetween(document, document.r, tip, 0, bend) };
    });
}

export function dendriteKey(documentId: number): string {
  return `dendrite-${documentId}`;
}

/** Liens utilisables : entre deux sujets présents, distincts, une seule fois par paire. */
function usableLinks(graph: TopicGraph): TopicGraph['links'] {
  const present = new Set(graph.topics.map((topic) => topic.id));
  const seen = new Set<string>();
  return graph.links.filter((link) => {
    if (link.sourceId === link.targetId || !present.has(link.sourceId) || !present.has(link.targetId)) return false;
    const pair = [link.sourceId, link.targetId].sort((a, b) => a - b).join('-');
    if (seen.has(pair)) return false;
    seen.add(pair);
    return true;
  });
}

/** Disposition complète : neurones, noyaux et membranes, dendrites, axones et cadre. */
export function layoutGraph(input: TopicGraph): GraphLayout {
  const graph: TopicGraph = { ...input, links: usableLinks(input) };
  if (graph.topics.length === 0) {
    return { documents: [], topics: [], dendrites: [], spines: [], axons: [], bounds: boundsOf([], []) };
  }
  const positions = simulate(graph);
  const at = (key: string): Point => positions.get(key) ?? { x: 0, y: 0 };

  const documents: LaidDocument[] = graph.topics.flatMap((topic) =>
    topic.documents.map((document) => ({
      id: document.id,
      topicId: topic.id,
      title: document.title,
      r: nodeRadius(document.questionCount),
      questionCount: document.questionCount,
      mastery: document.questionCount === 0 ? 0 : document.masteredCount / document.questionCount,
      dueCount: document.dueCount,
      ...at(`d${document.id}`),
    })),
  );

  const topics: LaidTopic[] = graph.topics.map((topic) => {
    const center = at(`t${topic.id}`);
    const reach = documents
      .filter((document) => document.topicId === topic.id)
      .map((document) => Math.hypot(document.x - center.x, document.y - center.y) + document.r);
    return {
      id: topic.id,
      name: topic.name,
      pattern: topic.pattern,
      documentCount: topic.documents.length,
      membrane: Math.max(NUCLEUS_CLEARANCE, ...reach) + MEMBRANE_PADDING,
      ...center,
    };
  });

  const nucleusOf = new Map(topics.map((topic) => [topic.id, topic]));
  const dendrites: Curve[] = documents.map((document, i) => {
    const nucleus = nucleusOf.get(document.topicId) ?? { x: document.x, y: document.y };
    const bend = i % 2 === 0 ? DENDRITE_BEND : -DENDRITE_BEND;
    return { key: dendriteKey(document.id), ...curveBetween(document, document.r, nucleus, NUCLEUS_RADIUS, bend) };
  });

  const axons: Curve[] = graph.links.flatMap((link, i) => {
    const source = nucleusOf.get(link.sourceId);
    const target = nucleusOf.get(link.targetId);
    if (!source || !target) return [];
    const bend = i % 2 === 0 ? AXON_BEND : -AXON_BEND;
    return [
      {
        key: `axon-${link.sourceId}-${link.targetId}`,
        // D'un noyau à l'autre : l'axone traverse les deux membranes, comme un prolongement des sujets.
        ...curveBetween(source, NUCLEUS_RADIUS, target, NUCLEUS_RADIUS, bend),
      },
    ];
  });

  const spines = documents.flatMap((document) => {
    const nucleus = nucleusOf.get(document.topicId) ?? document;
    return neuronSpines(document, Math.atan2(nucleus.y - document.y, nucleus.x - document.x));
  });

  return { documents, topics, dendrites, spines, axons, bounds: boundsOf(documents, topics) };
}
