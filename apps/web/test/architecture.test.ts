import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadArchitecture, loadContent } from "@lab/content-schema/node";
import { neighbor, planMap, type NodePlace } from "@/features/architecture/geometry";
import { partsOf, queryOf, readState } from "@/features/architecture/state";
import type { ArchitectureData, PartData } from "@/features/architecture/types";

const root = resolve(import.meta.dirname, "../../../content");
const source = loadArchitecture(root, loadContent(root));

type Point = [number, number];

/** True when the ways from a to b and from c to d cross. */
function cross(a: Point, b: Point, c: Point, d: Point) {
  const side = (p: Point, q: Point, r: Point) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}
const pairs = (points: Point[]) => points.slice(1).map((point, index) => [points[index], point] as const);

describe.each(source.views.map((view) => [view.id, view] as const))("the view %s", (_, view) => {
  // From the smallest window that has a map to the largest one that MapBoard.tsx allows.
  describe.each([760, 900, 1160])("on %i px", (width) => {
    const plan = planMap(view, width);

    it("holds every part inside its band", () => {
      expect(plan.nodes.map((node) => node.id)).toEqual(partsOf(view));
      for (const node of plan.nodes) {
        const band = plan.bands.find((entry) => node.y > entry.y && node.y < entry.y + entry.height);
        expect(band, node.id).toBeDefined();
        expect(node.x, node.id).toBeGreaterThanOrEqual(band?.labelWidth ?? Infinity);
        expect(node.x + node.width, node.id).toBeLessThan(width);
        expect(node.y + node.height, node.id).toBeLessThan((band?.y ?? 0) + (band?.height ?? 0));
      }
    });

    it("draws lines that touch no other part and cross no other line", () => {
      const inside = (node: NodePlace, [x, y]: Point) =>
        x > node.x - 4 && x < node.x + node.width + 4 && y > node.y - 4 && y < node.y + node.height + 4;
      for (const line of plan.lines) {
        const others = plan.nodes.filter((node) => node.id !== line.from && node.id !== line.to);
        const touched = others.filter((node) =>
          pairs(line.points).some(([from, to]) => {
            if (!from) return false;
            // Long straight pieces are looked at every few pixels.
            const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 5);
            return Array.from({ length: steps + 1 }, (_, index) => index / steps || 0).some((share) =>
              inside(node, [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]),
            );
          }),
        );
        expect(
          touched.map((node) => node.id),
          line.name,
        ).toEqual([]);
      }
      const crossings = plan.lines.flatMap((one, index) =>
        plan.lines
          .slice(index + 1)
          .filter((two) =>
            pairs(one.points).some(([a, b]) =>
              pairs(two.points).some(([c, d]) => a !== undefined && c !== undefined && cross(a, b, c, d)),
            ),
          )
          .map((two) => `${one.name} and ${two.name}`),
      );
      expect(crossings).toEqual([]);
    });

    it("ends every arrow at the part it leads to", () => {
      for (const line of plan.lines) {
        const target = plan.nodes.find((node) => node.id === line.to);
        const [x, y] = line.points.at(-1) ?? [NaN, NaN];
        expect([line.tip.x, line.tip.y], line.name).toEqual([x, y]);
        if (!target) throw new Error(line.to);
        const atSide = x === target.x || x === target.x + target.width;
        const atTopOrBottom = y === target.y || y === target.y + target.height;
        expect(atSide || atTopOrBottom, line.name).toBe(true);
        expect(x).toBeGreaterThanOrEqual(target.x);
        expect(x).toBeLessThanOrEqual(target.x + target.width);
      }
    });

    it("has room for the longest word of every name", () => {
      // 13 px DM Sans takes about 7.2 px for a letter. Sign, gap and padding take 36 px.
      const tight = plan.nodes.filter((node) => {
        const part = source.parts.get(node.id);
        const words = (part?.label ?? part?.name ?? "").split(" ").map((word) => word.length);
        return Math.max(...words) * 7.2 + 36 > node.width;
      });
      expect(tight.map((node) => node.id)).toEqual([]);
    });
  });

  it("can be walked with the arrow keys", () => {
    const { nodes } = planMap(view, 900);
    const reached = new Set([nodes[0]?.id ?? ""]);
    for (const id of reached)
      for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
        const next = neighbor(nodes, id, key);
        if (next) reached.add(next);
      }
    expect(reached.size).toBe(nodes.length);
    expect(neighbor(nodes, nodes[2]?.id ?? "", "Home")).toBe(nodes[0]?.id);
    expect(neighbor(nodes, nodes[2]?.id ?? "", "End")).toBe(nodes.at(-1)?.id);
    expect(neighbor(nodes, nodes[0]?.id ?? "", "ArrowLeft")).toBeNull();
  });
});

it("a line that would run through a part is refused", () => {
  const view = {
    id: "v",
    name: "V",
    question: "?",
    text: "",
    bands: [{ label: "B", rows: [["a"], ["b"], ["c"]] }],
    lines: ["a > c"],
  };
  expect(() => planMap(view, 800)).toThrow("a part stands between");
});

describe("the address of the map", () => {
  // The address only needs names, so the parts stand here without their texts.
  const data = {
    ...source,
    parts: [...source.parts.values()].map(({ id }) => ({ id }) as PartData),
  } as unknown as ArchitectureData;
  const read = (query: string) => {
    const { view, part, flow, step } = readState(data, new URLSearchParams(query));
    return [view.id, part?.id ?? null, flow?.id ?? null, step];
  };

  it("leads back to what was open", () => {
    expect(read("")).toEqual(["overview", null, null, 0]);
    expect(read(queryOf(data, { view: "storage", part: "wal" }))).toEqual(["storage", "wal", null, 0]);
    expect(read(queryOf(data, { view: "overview", part: "wal" }))).toEqual(["overview", "wal", null, 0]);
    expect(read(queryOf(data, { flow: "write", step: 3 }))).toEqual(["storage", null, "write", 3]);
    expect(queryOf(data, { view: "overview" })).toBe("");
    expect(queryOf(data, { flow: "write", step: 0 })).toBe("?flow=write");
  });

  it("finds a view that shows the part", () => {
    expect(read("part=gate")).toEqual(["access", "gate", null, 0]);
    expect(read("view=cluster&part=gate")).toEqual(["access", "gate", null, 0]);
    for (const id of source.parts.keys()) expect(read(`part=${id}`)[1]).toBe(id);
  });

  it("opens the map when a name does not exist", () => {
    expect(read("view=nowhere&part=nothing")).toEqual(["overview", null, null, 0]);
    expect(read("flow=nothing")).toEqual(["overview", null, null, 0]);
    expect(read("flow=write&step=99")).toEqual(["storage", null, "write", 6]);
    expect(read("flow=write&step=x")).toEqual(["storage", null, "write", 0]);
    expect(read("flow=write&step=-4")).toEqual(["storage", null, "write", 0]);
  });
});
