import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildCurriculum, loadContent } from "@lab/content-schema/node";
import { loadScenarios } from "@lab/lab-schema/node";
import { layout } from "@/features/labs/graph/layout";
import { sqlValue } from "@/features/labs/playground/Builder";
import { mayPass } from "@/features/labs/server/guard";

describe("which requests reach the lab runner", () => {
  const own = {
    host: "localhost:3000",
    origin: "http://localhost:3000",
    "content-type": "application/json",
    "sec-fetch-site": "same-origin",
  };
  const id = "0123456789abcdef0123456789abcdef";
  const ask = (method: string, path: string, headers: Record<string, string> = own) =>
    mayPass(method, path.split("/"), new Headers(headers));

  it("lets the page's own requests through", () => {
    expect(ask("GET", "health")).toBeNull();
    expect(ask("POST", "sessions")).toBeNull();
    expect(ask("POST", `sessions/${id}/execute`)).toBeNull();
    expect(ask("GET", `sessions/${id}/structure/lab`)).toBeNull();
    expect(ask("POST", `sessions/${id}/act`)).toBeNull();
    expect(ask("GET", `sessions/${id}/files/lab`)).toBeNull();
    expect(ask("GET", `sessions/${id}/page/lab/1/12`)).toBeNull();
    expect(ask("GET", `sessions/${id}/indexes/lab`)).toBeNull();
    expect(ask("GET", `sessions/${id}/index/lab/Member[city,mail]/=`)).toBeNull();
    expect(ask("GET", `sessions/${id}/index/lab/Word[name]/=ein Wort: ü`)).toBeNull();
  });

  it.each([
    ["an unknown path", "GET", "admin", own],
    ["a way out of the path", "GET", `sessions/${id}/structure/..`, own],
    ["a file by its name", "GET", `sessions/${id}/page/lab/schema.json/0`, own],
    ["a page with a negative number", "GET", `sessions/${id}/page/lab/1/-1`, own],
    ["a way out of the folder of an index", "GET", `sessions/${id}/index/lab/..%2F[x]/=1`, own],
    ["a key of many letters", "GET", `sessions/${id}/index/lab/Word[name]/=${"x".repeat(201)}`, own],
    ["an action by reading", "GET", `sessions/${id}/act`, own],
    ["another method", "PUT", "sessions", own],
    ["another site", "POST", "sessions", { ...own, origin: "http://evil.example" }],
    ["a site behind the browser's own mark", "GET", "sessions", { ...own, "sec-fetch-site": "cross-site" }],
    ["a name that points to this computer", "GET", "health", { ...own, host: "evil.example" }],
    ["a form", "POST", "sessions", { ...own, "content-type": "text/plain" }],
  ])("refuses %s", (_, method, path, headers) => {
    expect(ask(method, path, headers)).not.toBeNull();
  });
});

describe("the form of the Playground", () => {
  it("writes numbers as numbers and everything else as text", () => {
    expect(["40", "-1.5", "true", "0x1", "it's", "1; DROP TYPE A"].map(sqlValue)).toEqual([
      "40",
      "-1.5",
      "true",
      "'0x1'",
      "'it\\'s'",
      "'1; DROP TYPE A'",
    ]);
  });
});

describe("the drawing of a graph", () => {
  const graph = {
    vertices: Array.from({ length: 30 }, (_, index) => ({ id: `#1:${index}` })),
    edges: Array.from({ length: 29 }, (_, index) => ({ from: `#1:${index}`, to: `#1:${index + 1}` })),
  };

  it("is the same each time, and inside the panel", () => {
    const { places } = layout(graph, 600, 400);
    expect([...layout(graph, 600, 400).places]).toEqual([...places]);
    for (const { x, y } of places.values()) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(600);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(400);
    }
  });

  it("puts one vertex in the middle", () => {
    expect(layout({ vertices: [{ id: "#1:0" }], edges: [] }, 600, 400).places.get("#1:0")).toEqual({
      x: 300,
      y: 200,
    });
  });
});

it("every scenario belongs to a lab and names lessons of the curriculum", () => {
  const root = resolve(import.meta.dirname, "../../../content");
  const content = loadContent(root);
  const known = {
    labs: content.labs.map(({ id }) => id),
    lessons: buildCurriculum(content).flatMap((level) => level.lessons.map(({ id }) => id)),
  };
  for (const { id, lab, lessons } of loadScenarios(root)) {
    expect(known.labs, id).toContain(lab);
    for (const lesson of lessons) expect(known.lessons, id).toContain(lesson);
  }
});
