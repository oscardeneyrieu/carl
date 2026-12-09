import type { TopicGraph } from '@/db/repositories';
import {
  curveBetween,
  layoutGraph,
  neuronSpines,
  nodeRadius,
  MAX_NODE_RADIUS,
  MIN_NODE_RADIUS,
} from '@/lib/graph-layout';

function doc(id: number, questionCount = 4, masteredCount = 0, dueCount = 0) {
  return { id, title: `Document ${id}`, questionCount, masteredCount, dueCount };
}

const GRAPH: TopicGraph = {
  topics: [
    { id: 1, name: 'Mémoire', pattern: 'solid', documents: [doc(1, 12, 6, 2), doc(2), doc(3, 0)] },
    { id: 2, name: 'Sommeil', pattern: 'hatch', documents: [doc(4, 30), doc(5)] },
    { id: 3, name: 'Isolé', pattern: 'dots', documents: [doc(6)] },
  ],
  links: [{ sourceId: 1, targetId: 2 }],
  dueTotal: 2,
};

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

describe('nodeRadius', () => {
  it('grows with the number of questions, within bounds', () => {
    expect(nodeRadius(0)).toBe(MIN_NODE_RADIUS);
    expect(nodeRadius(4)).toBeGreaterThan(nodeRadius(1));
    expect(nodeRadius(10_000)).toBe(MAX_NODE_RADIUS);
  });
});

describe('curveBetween', () => {
  it('starts and ends on the edge of both circles', () => {
    const curve = curveBetween({ x: 0, y: 0 }, 10, { x: 100, y: 0 }, 20, 0.2);

    expect(curve.from).toEqual({ x: 10, y: 0 });
    expect(curve.to).toEqual({ x: 80, y: 0 });
  });

  it('bends its control point sideways, on the side given by the sign', () => {
    const left = curveBetween({ x: 0, y: 0 }, 0, { x: 100, y: 0 }, 0, 0.2);
    const right = curveBetween({ x: 0, y: 0 }, 0, { x: 100, y: 0 }, 0, -0.2);

    expect(left.control.x).toBeCloseTo(50);
    expect(left.control.y).toBeCloseTo(20);
    expect(right.control.y).toBeCloseTo(-20);
  });

  it('does not break on two points at the same place', () => {
    const curve = curveBetween({ x: 5, y: 5 }, 3, { x: 5, y: 5 }, 3, 0.2);

    expect(Number.isFinite(curve.control.x)).toBe(true);
    expect(curve.from).toEqual({ x: 5, y: 5 });
  });
});

describe('layoutGraph', () => {
  it('returns an empty layout for an empty graph', () => {
    const layout = layoutGraph({ topics: [], links: [], dueTotal: 0 });

    expect(layout.documents).toEqual([]);
    expect(layout.topics).toEqual([]);
    expect(layout.spines).toEqual([]);
    expect(layout.bounds).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
  });

  it('places every document with its stats', () => {
    const layout = layoutGraph(GRAPH);
    const first = layout.documents.find((d) => d.id === 1)!;

    expect(layout.documents).toHaveLength(6);
    expect(first).toMatchObject({ topicId: 1, title: 'Document 1', questionCount: 12, dueCount: 2, mastery: 0.5 });
    expect(first.r).toBe(nodeRadius(12));
    expect(layout.documents.find((d) => d.id === 3)!.mastery).toBe(0);
  });

  it('never overlaps two documents', () => {
    const { documents } = layoutGraph(GRAPH);

    for (const a of documents) {
      for (const b of documents) {
        if (a.id < b.id) expect(distance(a, b)).toBeGreaterThanOrEqual(a.r + b.r);
      }
    }
  });

  it('keeps each document closer to its own topic than to any other', () => {
    const layout = layoutGraph(GRAPH);

    for (const document of layout.documents) {
      const own = layout.topics.find((t) => t.id === document.topicId)!;
      for (const other of layout.topics) {
        if (other.id !== own.id) expect(distance(document, own)).toBeLessThan(distance(document, other));
      }
    }
  });

  it('draws a dendrite from each document to its topic and an axon per topic link', () => {
    const layout = layoutGraph(GRAPH);

    expect(layout.dendrites).toHaveLength(6);
    expect(layout.axons.map((a) => a.key)).toEqual(['axon-1-2']);
  });

  it('wraps each topic in a membrane that contains its documents', () => {
    const layout = layoutGraph(GRAPH);

    for (const topic of layout.topics) {
      for (const document of layout.documents.filter((d) => d.topicId === topic.id)) {
        expect(distance(document, topic) + document.r).toBeLessThanOrEqual(topic.membrane);
      }
    }
  });

  it('keeps the membranes of different topics apart', () => {
    const { topics } = layoutGraph(GRAPH);

    for (const a of topics) {
      for (const b of topics) {
        if (a.id < b.id) expect(distance(a, b)).toBeGreaterThan(a.membrane + b.membrane);
      }
    }
  });

  it('separates topics even when they all start at the same place', () => {
    const crowded: TopicGraph = {
      topics: Array.from({ length: 6 }, (_, i) => ({
        id: i + 1,
        name: `Sujet ${i + 1}`,
        pattern: 'solid' as const,
        documents: [doc(i * 10 + 1, 30), doc(i * 10 + 2, 30), doc(i * 10 + 3, 30)],
      })),
      links: [],
      dueTotal: 0,
    };
    const { topics } = layoutGraph(crowded);

    for (const a of topics) {
      for (const b of topics) {
        if (a.id < b.id) expect(distance(a, b)).toBeGreaterThan(a.membrane + b.membrane);
      }
    }
  });

  it('grows spines around each neuron, away from its dendrite', () => {
    const layout = layoutGraph(GRAPH);

    expect(layout.spines.length).toBeGreaterThanOrEqual(layout.documents.length * 3);
    expect(new Set(layout.spines.map((spine) => spine.key)).size).toBe(layout.spines.length);
  });

  it('gives the same layout for the same graph', () => {
    expect(layoutGraph(GRAPH)).toEqual(layoutGraph(GRAPH));
  });

  it('frames every node in its bounds', () => {
    const { bounds, documents, topics } = layoutGraph(GRAPH);

    for (const node of [...documents, ...topics]) {
      expect(node.x).toBeGreaterThan(bounds.minX);
      expect(node.x).toBeLessThan(bounds.maxX);
      expect(node.y).toBeGreaterThan(bounds.minY);
      expect(node.y).toBeLessThan(bounds.maxY);
    }
  });
});

describe('neuronSpines', () => {
  it('starts each spine on the edge of the neuron and leaves the dendrite side free', () => {
    const neuron = { id: 3, x: 0, y: 0, r: 10 };
    const spines = neuronSpines(neuron, 0);

    expect(spines.length).toBeGreaterThanOrEqual(3);
    for (const spine of spines) {
      expect(Math.hypot(spine.from.x, spine.from.y)).toBeCloseTo(10);
      const angle = Math.atan2(spine.to.y, spine.to.x);
      expect(Math.abs(angle)).toBeGreaterThan(0.7);
    }
  });
});

describe('layoutGraph links', () => {
  it('ignores links to missing topics, self-links and duplicates', () => {
    const graph: TopicGraph = {
      ...GRAPH,
      links: [
        { sourceId: 1, targetId: 2 },
        { sourceId: 2, targetId: 1 },
        { sourceId: 1, targetId: 1 },
        { sourceId: 1, targetId: 99 },
      ],
    };

    expect(() => layoutGraph(graph)).not.toThrow();
    expect(layoutGraph(graph).axons.map((axon) => axon.key)).toEqual(['axon-1-2']);
  });
});
