import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { checkArchitecture, loadArchitecture, partsOfView, type Architecture } from "../src/architecture.ts";
import { loadContent } from "../src/load.ts";

const root = resolve(import.meta.dirname, "../../../content");
const content = loadContent(root);
const architecture = loadArchitecture(root, content);

/** The problems that one change to the real content causes. */
function problems(change: (copy: Architecture) => void): string[] {
  const copy = structuredClone(architecture);
  change(copy);
  return checkArchitecture(copy, content).map((issue) => issue.message);
}
const first = <T>(list: Iterable<T>): T => {
  const [item] = list;
  if (item === undefined) throw new Error("Nothing there");
  return item;
};

describe("the architecture", () => {
  it("has no problem as it stands", () => {
    expect(problems(() => undefined)).toEqual([]);
  });

  it("joins every part to at least one other", () => {
    const joined = new Set(architecture.links.flatMap((link) => [link.from, link.to]));
    expect([...architecture.parts.keys()].filter((id) => !joined.has(id))).toEqual([]);
  });

  it("explains every line that a view draws, from either end", () => {
    for (const view of architecture.views) {
      const lines = new Set(view.lines);
      const back = view.lines.filter((line) => lines.has(line.split(" > ").reverse().join(" > ")));
      expect(back, view.id).toEqual([]);
    }
  });

  it("keeps its sentences short", () => {
    const texts = [...architecture.parts.values()].flatMap((part) =>
      [...part.what, part.why, ...part.how].map((statement) => statement.text),
    );
    const steps = architecture.flows.flatMap((flow) => flow.steps.map((step) => step.text));
    expect([...texts, ...steps].filter((text) => text.length > 260)).toEqual([]);
    expect([...architecture.parts.values()].filter((part) => part.short.length > 90)).toEqual([]);
  });
});

describe("a mistake in the architecture stops the build", () => {
  it("when a sentence has no evidence and does not say so", () => {
    expect(
      problems(({ parts }) => {
        Object.assign(first(parts.values()).why, { claims: [], sources: [], simplified: false });
      }),
    ).toEqual([expect.stringContaining('Needs a claim, a source or "simplified"')]);
  });

  it("when a sentence is called simplified and names evidence", () => {
    expect(problems(({ parts }) => (first(parts.values()).why.simplified = true))).toEqual([
      expect.stringContaining("Simplified, and yet it names evidence"),
    ]);
  });

  it("when a claim, a source, a lesson or a lab does not exist", () => {
    const found = problems(({ parts, links }) => {
      const part = first(parts.values());
      part.why.claims.push("no-such-claim");
      part.lessons.push("no-such-lesson");
      part.labs.push("no-such-lab");
      first(links).sources.push("no-such-source");
    });
    expect(found).toHaveLength(4);
    for (const kind of ["claim", "lesson", "lab", "source"])
      expect(found.join("\n")).toContain(`Unknown ${kind} "no-such-${kind}"`);
  });

  it("when a source belongs to another release", () => {
    const other = structuredClone(content);
    const link = architecture.links.find((entry) => entry.sources.length > 0);
    const source = other.sources.get(link?.sources[0] ?? "");
    if (source && source.kind !== "article") source.commit = "0".repeat(40);
    expect(checkArchitecture(architecture, other).map((issue) => issue.message)).toContainEqual(
      expect.stringContaining("belongs to another release"),
    );
  });

  it("when no view shows a part", () => {
    expect(
      problems(({ views }) => {
        for (const view of views) {
          view.lines = view.lines.filter((line) => !line.includes("backup"));
          for (const band of view.bands)
            band.rows = band.rows.map((row) => row.map((id) => (id === "backup" ? null : id)));
        }
      }),
    ).toEqual(['No view shows the part "backup"']);
  });

  it("when a step leaves the view it is shown in", () => {
    const outside = [...architecture.parts.keys()].find((id) => {
      const flow = first(architecture.flows);
      const view = architecture.views.find((candidate) => candidate.id === flow.view);
      return view && !partsOfView(view).includes(id);
    });
    expect(problems(({ flows }) => first(first(flows).steps).parts.push(outside ?? ""))).toEqual([
      expect.stringContaining(`Unknown part of the view "${outside ?? ""}"`),
    ]);
  });
});
