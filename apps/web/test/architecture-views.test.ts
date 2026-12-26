import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createSearch } from "@/features/search/search";

// Next.js replaces this package in a build. It only keeps such modules out of the browser.
vi.mock("server-only", () => ({}));
vi.stubEnv("CONTENT_DIR", resolve(import.meta.dirname, "../../../content"));

const { architecture } = await import("@/features/architecture/data");
const { FlowPanel } = await import("@/features/architecture/FlowPanel");
const { MapBoard } = await import("@/features/architecture/MapBoard");
const { PartPanel } = await import("@/features/architecture/PartPanel");
const { ViewPanel } = await import("@/features/architecture/ViewPanel");
const { partsOf } = await import("@/features/architecture/state");
const { searchEntries } = await import("@/features/search/index-data");

const data = architecture();
const nothing = () => undefined;
const count = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].length;

describe("the panel", () => {
  it.each(data.parts.map((part) => [part.id, part] as const))("explains the part %s", (_, part) => {
    const view = data.views.find((candidate) => partsOf(candidate).includes(part.id)) ?? data.views[0];
    if (!view) throw new Error("No view");
    const html = renderToStaticMarkup(
      createElement(PartPanel, {
        data,
        part,
        view,
        heading: null,
        onPart: nothing,
        onView: nothing,
        onClose: nothing,
      }),
    );
    for (const title of ["What it does", "Why it is there", "Works with", "Go deeper"])
      expect(html).toContain(title);
    // Each sentence shows its proof, or that it is simplified.
    const sentences = [...part.what, part.why, ...part.how];
    expect(count(html, /How we know|Simplified/g)).toBeGreaterThanOrEqual(sentences.length);
    expect(html).not.toMatch(/undefined|`|\]\(\//);
    expect(count(html, /<a href="https:\/\/github\.com\/ArcadeData\//g)).toBeGreaterThan(0);
  });

  it.each(data.flows.map((flow) => [flow.id, flow] as const))("tells every step of %s", (_, flow) => {
    flow.steps.forEach((entry, step) => {
      const html = renderToStaticMarkup(
        createElement(FlowPanel, {
          flow,
          step,
          sources: data.sources,
          heading: null,
          onStep: nothing,
          onClose: nothing,
        }),
      );
      expect(html).toContain(`Step ${step + 1} of ${flow.steps.length}`);
      expect(html).toMatch(/How we know|Simplified/);
      expect(html).not.toMatch(/undefined|`/);
      expect(html.includes("Go deeper")).toBe(step === flow.steps.length - 1);
      expect(entry.parts.length).toBeGreaterThan(0);
    });
  });

  it("asks the question of a view while nothing is open", () => {
    for (const view of data.views) {
      const html = renderToStaticMarkup(createElement(ViewPanel, { data, view, onFlow: nothing }));
      expect(html).toContain(view.question.replaceAll("'", "&#x27;"));
    }
  });
});

describe("the map", () => {
  it("lights the parts and lines of a step, and quiets the others", () => {
    for (const flow of data.flows) {
      const view = data.views.find((candidate) => candidate.id === flow.view);
      if (!view) throw new Error(flow.view);
      flow.steps.forEach((entry, step) => {
        const state = { view, part: null, flow, step };
        const html = renderToStaticMarkup(createElement(MapBoard, { data, state, zoom: 1, onPart: nothing }));
        expect(count(html, /<button[^>]*data-state="lit"/g)).toBe(entry.parts.length);
        expect(count(html, /<g data-state="moving"/g)).toBe(entry.lines.length);
        expect(count(html, /<button[^>]*data-state="quiet"/g)).toBe(
          partsOf(view).length - entry.parts.length,
        );
        expect(count(html, /<button[^>]*tabindex="0"/g)).toBe(1);
      });
    }
  });

  it("links to the text version before the scripts start", () => {
    const [view] = data.views;
    if (!view) throw new Error("No view");
    const state = { view, part: null, flow: null, step: 0 };
    const html = renderToStaticMarkup(createElement(MapBoard, { data, state, zoom: 1, onPart: null }));
    expect(count(html, /<a [^>]*href="#part-/g)).toBe(partsOf(view).length);
    expect(html).not.toContain("<button");
  });
});

describe("the search", () => {
  const search = createSearch(searchEntries());

  it("finds every part by its name", () => {
    const lost = data.parts.filter(
      (part) => !search(part.name).some((entry) => entry.href === `/architecture?part=${part.id}`),
    );
    expect(lost.map((part) => part.name)).toEqual([]);
  });

  it("still puts the lesson on supernodes first", () => {
    expect(search("supernode")[0]?.kind).toBe("Lesson");
  });
});
