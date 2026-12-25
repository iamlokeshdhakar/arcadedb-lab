import { describe, expect, it } from "vitest";
import { claimLevels, exampleState, isOnShow, isVerified, sourceUrl } from "../src/evidence.ts";
import { exampleHash } from "../src/hash.ts";
import { exampleSchema, type Claim, type Example, type Run, type Source } from "../src/schemas.ts";

const claim: Claim = {
  id: "c",
  statement: "S",
  kind: "fact",
  docsDisagree: false,
  evidence: [{ level: "documented" }, { level: "source-verified" }],
};
const guess: Claim = { ...claim, evidence: [{ level: "unverified" }] };
const example: Example = exampleSchema.parse({
  id: "e",
  title: "E",
  language: "sql",
  statement: "SELECT 1",
});
const run = (change: Partial<Run> = {}): Run => ({
  id: "r",
  writtenBy: "example-harness",
  example: "e",
  exampleHash: exampleHash(example, "26.12.1"),
  version: "26.12.1",
  build: { kind: "release-archive", name: "a.tar.gz", sha256: "a".repeat(64) },
  java: "21",
  output: "[]",
  settings: {},
  machine: "m",
  startedAt: "2026-12-23T10:00:00Z",
  endedAt: "2026-12-23T10:00:01Z",
  result: "pass",
  ...change,
});

describe("claims", () => {
  it("carry several labels, always in the same order", () => {
    expect(claimLevels(claim)).toEqual(["source-verified", "documented"]);
  });

  it("verify a lesson only when all of them have evidence", () => {
    expect(isVerified([claim])).toBe(true);
    expect(isVerified([claim, guess])).toBe(false);
    expect(isVerified([])).toBe(false);
  });
});

describe("examples", () => {
  const state = (runs: Run[], version = "26.12.1", item = example) =>
    exampleState(item, exampleHash(item, version), runs, version).state;

  it("lose the label when the site moves to another release", () => {
    expect(state([run()])).toBe("tested");
    expect(state([run()], "27.1.1")).toBe("not-tested");
  });

  it("lose the label when their text changes", () => {
    expect(state([run()], "26.12.1", { ...example, statement: "SELECT 2" })).toBe("not-tested");
    expect(state([run()], "26.12.1", { ...example, setup: "CREATE" })).toBe("not-tested");
  });

  it("lose the label when an example before them changes", () => {
    const next = { ...example, id: "next", after: "e" };
    const hash = (first: Example) => exampleHash(next, "26.12.1", new Map([["e", first]]));
    expect(hash(example)).not.toBe(hash({ ...example, statement: "SELECT 2" }));
  });

  it("follow the latest run", () => {
    const later = run({ id: "r2", endedAt: "2026-12-24T10:00:00Z", result: "fail" });
    expect(state([later, run()])).toBe("failed");
  });
});

describe("lessons", () => {
  it("are open to readers while they wait for their second check", () => {
    expect((["planned", "draft", "in-review", "published"] as const).filter(isOnShow)).toEqual([
      "in-review",
      "published",
    ]);
  });
});

describe("source links", () => {
  it("name the commit and the lines", () => {
    const source: Source = {
      id: "s",
      kind: "docs",
      title: "T",
      verifies: "V",
      repository: "ArcadeData/arcadedb-docs",
      commit: "a".repeat(40),
      path: "src/basics.adoc",
      lines: "10-12",
    };
    expect(sourceUrl(source)).toBe(
      `https://github.com/ArcadeData/arcadedb-docs/blob/${"a".repeat(40)}/src/basics.adoc?plain=1#L10-L12`,
    );
  });
});
