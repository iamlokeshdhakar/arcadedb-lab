export interface Point {
  x: number;
  y: number;
}

/** What the drawing needs to know about a graph. */
interface Shape {
  vertices: { id: string }[];
  edges: { from: string; to: string }[];
}

/**
 * Places the vertices: connected ones pull each other together, all of them push each other away.
 * The same graph always gives the same picture. A vertex that was there before starts from its old place.
 */
export function layout(graph: Shape, width: number, height: number, before?: ReadonlyMap<string, Point>) {
  const nodes = graph.vertices.map(({ id }, index) => {
    // A sunflower: even, and different for every position.
    const angle = index * 2.399963;
    const radius = 0.42 * Math.sqrt((index + 0.5) / Math.max(graph.vertices.length, 1));
    const old = before?.get(id);
    return { id, x: old?.x ?? 0.5 + radius * Math.cos(angle), y: old?.y ?? 0.5 + radius * Math.sin(angle) };
  });
  const at = new Map(nodes.map((node, index) => [node.id, index]));
  const links = graph.edges.flatMap(({ from, to }) => {
    const [one, two] = [at.get(from), at.get(to)];
    return one === undefined || two === undefined || one === two ? [] : [[one, two] as const];
  });
  const ideal = 0.75 / Math.sqrt(Math.max(nodes.length, 4));
  const rounds = nodes.length > 1 ? 260 : 0;
  for (let round = 0; round < rounds; round++) {
    const heat = 0.06 * (1 - round / rounds) + 0.001;
    const push = nodes.map(() => ({ x: 0, y: 0 }));
    for (let one = 0; one < nodes.length; one++) {
      for (let two = one + 1; two < nodes.length; two++) {
        const [a, b, forA, forB] = [nodes[one], nodes[two], push[one], push[two]];
        if (!a || !b || !forA || !forB) continue;
        const [dx, dy] = [a.x - b.x || 0.001 * (one - two), a.y - b.y || 0.001];
        const force = (ideal * ideal) / Math.max(dx * dx + dy * dy, 0.0001);
        forA.x += dx * force;
        forA.y += dy * force;
        forB.x -= dx * force;
        forB.y -= dy * force;
      }
    }
    for (const [one, two] of links) {
      const [a, b, forA, forB] = [nodes[one], nodes[two], push[one], push[two]];
      if (!a || !b || !forA || !forB) continue;
      const [dx, dy] = [a.x - b.x, a.y - b.y];
      const force = Math.sqrt(dx * dx + dy * dy) / ideal;
      forA.x -= dx * force;
      forA.y -= dy * force;
      forB.x += dx * force;
      forB.y += dy * force;
    }
    nodes.forEach((node, index) => {
      const force = push[index];
      if (!force) return;
      // Vertices without edges stay near the others.
      force.x += (0.5 - node.x) * 1.2;
      force.y += (0.5 - node.y) * 1.2;
      const length = Math.hypot(force.x, force.y) || 1;
      const step = Math.min(length, heat);
      node.x += (force.x / length) * step;
      node.y += (force.y / length) * step;
    });
  }
  const unit = new Map<string, Point>(nodes.map(({ id, x, y }) => [id, { x, y }]));
  return { unit, places: fit(unit, width, height) };
}

/** Stretches the picture over the panel, with room for the names at the edge. */
export function fit(unit: ReadonlyMap<string, Point>, width: number, height: number): Map<string, Point> {
  const [xs, ys] = [[...unit.values()].map(({ x }) => x), [...unit.values()].map(({ y }) => y)];
  const place = (value: number, all: number[], size: number, margin: number) => {
    const [low, high] = [Math.min(...all), Math.max(...all)];
    return high - low < 0.001 ? size / 2 : margin + ((value - low) / (high - low)) * (size - 2 * margin);
  };
  return new Map(
    [...unit].map(([id, { x, y }]) => [id, { x: place(x, xs, width, 48), y: place(y, ys, height, 48) }]),
  );
}
