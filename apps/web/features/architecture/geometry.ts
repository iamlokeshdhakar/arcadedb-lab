import type { ViewData } from "./types";

/** Where everything stands on the map. Plain arithmetic, so that a test can check every view. */

export const nodeHeight = 50;
/** The free space between two rows. The lines run through it. */
export const channel = 46;
const bandPad = 14;
const between = channel - 2 * bandPad;
const margin = 1;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NodePlace extends Box {
  id: string;
  row: number;
  column: number;
}

export interface LinePlace {
  name: string;
  from: string;
  to: string;
  path: string;
  /** Points along the line, for tests. */
  points: [number, number][];
  /** The tip of the arrow and the way it looks, in degrees. 0 points down. */
  tip: { x: number; y: number; turn: number };
}

export interface MapPlan {
  width: number;
  height: number;
  bands: (Box & { label: string; labelWidth: number })[];
  nodes: NodePlace[];
  lines: LinePlace[];
}

type Point = [number, number];

/** Thrown when a line has no free way. The content has to change then, not the drawing. */
export class NoWayError extends Error {}

export function planMap(view: ViewData, width: number): MapPlan {
  const columns = view.bands[0]?.rows[0]?.length ?? 1;
  const labelWidth = width < 860 ? 80 : 98;
  const gap = width < 860 ? 20 : 28;
  const nodeWidth = (width - labelWidth - bandPad - (columns - 1) * gap) / columns;
  const left = (column: number) => labelWidth + column * (nodeWidth + gap);

  const nodes: NodePlace[] = [];
  const bands: MapPlan["bands"] = [];
  const grid: (string | null)[][] = [];
  let y = margin;
  for (const band of view.bands) {
    const top = y;
    y += bandPad;
    band.rows.forEach((row, index) => {
      if (index > 0) y += channel;
      row.forEach((id, column) => {
        if (id)
          nodes.push({
            id,
            row: grid.length,
            column,
            x: left(column),
            y,
            width: nodeWidth,
            height: nodeHeight,
          });
      });
      grid.push(row);
      y += nodeHeight;
    });
    y += bandPad;
    bands.push({
      label: band.label,
      labelWidth,
      x: margin,
      y: top,
      width: width - 2 * margin,
      height: y - top,
    });
    y += between;
  }
  return { width, height: y - between + margin, bands, nodes, lines: drawLines(view.lines, nodes, grid) };
}

interface Draft {
  name: string;
  from: NodePlace;
  to: NodePlace;
  /** The end that lies higher, and the one that lies lower. The same row for a level line. */
  upper: NodePlace;
  lower: NodePlace;
  /** The column in which a long line passes the rows between. */
  via: number;
}

function drawLines(names: string[], nodes: NodePlace[], grid: (string | null)[][]): LinePlace[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const free = (row: number, column: number) => grid[row]?.[column] === null;

  const drafts = names.map((name): Draft => {
    const [from, to] = name.split(" > ").map((id) => byId.get(id));
    if (!from || !to) throw new NoWayError(`${name}: an end is missing`);
    const [upper, lower] = from.row <= to.row ? [from, to] : [to, from];
    if (from.row === to.row) {
      const [first, last] = [from.column, to.column].sort((a, b) => a - b) as [number, number];
      for (let column = first + 1; column < last; column += 1)
        if (!free(from.row, column)) throw new NoWayError(`${name}: a part stands between`);
      return { name, from, to, upper, lower, via: from.column };
    }
    const rows = Array.from({ length: lower.row - upper.row - 1 }, (_, index) => upper.row + 1 + index);
    const via = [upper.column, lower.column].find((column) => rows.every((row) => free(row, column)));
    if (via === undefined) throw new NoWayError(`${name}: a part stands between`);
    return { name, from, to, upper, lower, via };
  });

  // Lines that leave the same side of a part spread out, in the order in which they lead away.
  const port = (node: NodePlace, side: "top" | "bottom", draft: Draft) => {
    const sharing = drafts
      .filter((other) => other.from.row !== other.to.row)
      .filter((other) => (side === "bottom" ? other.upper : other.lower) === node)
      .map((other) => {
        const end = side === "bottom" ? other.lower : other.upper;
        return { other, toward: other.via === node.column && end.column === node.column ? node.x : end.x };
      })
      .sort((a, b) => a.toward - b.toward);
    const at = sharing.findIndex(({ other }) => other === draft);
    const step = Math.min(22, (node.width * 0.7) / Math.max(1, sharing.length - 1));
    return node.x + node.width / 2 + (at - (sharing.length - 1) / 2) * step;
  };
  const sharing = (draft: Draft, side: "upper" | "lower") =>
    drafts.filter((other) => other.from.row !== other.to.row && other[side] === draft[side]).length;

  return drafts.map((draft): LinePlace => {
    const { name, from, to, upper, lower, via } = draft;
    if (from.row === to.row) {
      const right = to.x > from.x;
      const y = from.y + from.height / 2;
      const start: Point = [right ? from.x + from.width : from.x, y];
      const end: Point = [right ? to.x : to.x + to.width, y];
      return {
        name,
        from: from.id,
        to: to.id,
        path: `M${round(start)}L${round(end)}`,
        points: [start, end],
        tip: { x: end[0], y, turn: right ? -90 : 90 },
      };
    }
    const top: Point = [port(upper, "bottom", draft), upper.y + upper.height];
    const bottom: Point = [port(lower, "top", draft), lower.y];
    // Between parts of one column, the line is straight. The side with more lines says where.
    if (upper.column === lower.column) {
      if (sharing(draft, "upper") > sharing(draft, "lower")) bottom[0] = top[0];
      else top[0] = bottom[0];
    }
    // A long line first runs straight in its free column, and bends in one channel only.
    const bendsLow = via === upper.column;
    const bend: [Point, Point] = bendsLow
      ? [[top[0], bottom[1] - channel], bottom]
      : [top, [bottom[0], top[1] + channel]];
    const [a, b] = bend;
    const middle = (a[1] + b[1]) / 2;
    const down = [
      `M${round(top)}`,
      bendsLow ? `L${round(a)}` : "",
      `C${round([a[0], middle])} ${round([b[0], middle])} ${round(b)}`,
      bendsLow ? "" : `L${round(bottom)}`,
    ].join("");
    const curve = Array.from({ length: 21 }, (_, index) => onCurve(a, b, middle, index / 20));
    const points = [top, ...curve, bottom];
    const goesDown = from === upper;
    const [tipX, tipY] = goesDown ? bottom : top;
    return {
      name,
      from: from.id,
      to: to.id,
      path: down,
      points: goesDown ? points : points.reverse(),
      tip: { x: tipX, y: tipY, turn: goesDown ? 0 : 180 },
    };
  });
}

/** A point of the bend, whose two handles lie at half height. */
function onCurve(a: Point, b: Point, middle: number, t: number): Point {
  const u = 1 - t;
  const mix = (p0: number, p1: number, p2: number, p3: number) =>
    u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  return [mix(a[0], a[0], b[0], b[0]), mix(a[1], middle, middle, b[1])];
}

const round = ([x, y]: Point) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;

/** The part that an arrow key leads to: the nearest one in this direction. */
export function neighbor(nodes: NodePlace[], id: string, key: string): string | null {
  const from = nodes.find((node) => node.id === id);
  if (!from) return null;
  if (key === "Home") return nodes[0]?.id ?? null;
  if (key === "End") return nodes.at(-1)?.id ?? null;
  const sign = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
  if (key === "ArrowLeft" || key === "ArrowRight") {
    // Along the row, and from its end on to the next one.
    return nodes[nodes.indexOf(from) + sign]?.id ?? null;
  }
  if (key !== "ArrowUp" && key !== "ArrowDown") return null;
  const rows = [...new Set(nodes.map((node) => node.row))].sort((a, b) => a - b);
  const row = rows[rows.indexOf(from.row) + sign];
  const inRow = nodes.filter((node) => node.row === row);
  inRow.sort((a, b) => Math.abs(a.column - from.column) - Math.abs(b.column - from.column));
  return inRow[0]?.id ?? null;
}
