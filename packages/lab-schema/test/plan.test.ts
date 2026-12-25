import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { stagesOf, type Outcome, type Stage } from "../src/index.ts";

interface Sample {
  language: string;
  mode: string;
  question: string;
  plan: NonNullable<Outcome["plan"]>;
}

/** Plans of a real ArcadeDB, from 23 December 2026. */
const samples = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "files/plans.json"), "utf8"),
) as Sample[];

const find = (mode: string, question: string): Stage[] => {
  const sample = samples.find((each) => each.mode === mode && each.question.startsWith(question));
  if (!sample) throw new Error(`No plan for ${question}`);
  return stagesOf(sample.plan);
};
const all = (stages: Stage[]): Stage[] =>
  stages.flatMap((stage) => [...stage.sides.flat().flatMap((side) => all([side])), stage]);

describe("the steps of a plan", () => {
  it("every plan has steps, and nearly every step has plain words", () => {
    expect(samples).toHaveLength(40);
    const unknown = samples.flatMap(({ question, plan }) => {
      const stages = all(stagesOf(plan));
      expect(stages.length, question).toBeGreaterThan(0);
      return stages.filter(({ does }) => does === null).map(({ name }) => name);
    });
    expect([...new Set(unknown)].filter((name) => name !== "BIND $matched")).toEqual([]);
  });

  it("no line of a plan is lost", () => {
    for (const { question, plan } of samples) {
      const stages = all(stagesOf(plan));
      const buckets = (plan.text.match(/\+ (SCAN WITH FILTER|FETCH FROM) BUCKET/g) ?? []).length;
      const lines = plan.text
        .split("\n")
        .filter((line) => /^\s*[|+ -]*\+ [A-Z]|^OrderByStep$/.test(line)).length;
      const inside = stages.flatMap(({ detail }) => detail).filter((text) => text.startsWith("+ ")).length;
      expect(stages.length + buckets + inside, `${question}\n${plan.text}`).toBe(lines);
    }
  });

  it("measures only in a profile", () => {
    const profile = find("profile", "SELECT FROM Person WHERE nick=");
    expect(profile).toMatchObject([
      { does: "Reads every Person and keeps what fits", detail: ["nick = 'n7'"] },
    ]);
    expect(profile[0]?.micros).toBeGreaterThan(0);
    expect(find("explain", "SELECT FROM Person WHERE nick=")[0]?.micros).toBeNull();
  });

  it("puts the first step of a Cypher plan first, with the guess of the planner", () => {
    const stages = find("profile", "MATCH (a:Person)-[:Lives]->(c:City) WHERE a.age > 80");
    expect(stages[0]).toMatchObject({
      does: "Finds a range in the index Person[age]",
      guess: 90,
      micros: null,
    });
    expect(stages.findIndex(({ name }) => name.startsWith("ExpandAll"))).toBeGreaterThan(0);
    expect(stages.at(-1)?.name).toMatch(/^FINAL PROJECTION/);
    expect(stages.some(({ rows }) => rows === 27)).toBe(true);
  });

  it("shows two sides that come together", () => {
    const pairs = find("explain", "MATCH (a:Person {name:'p1'}), (c:City)");
    const both = pairs.find(({ sides }) => sides.length > 0);
    expect(both?.name).toMatch(/^CartesianProduct/);
    expect(both?.sides.map((side) => side.at(-1)?.does)).toEqual([
      "Finds one key in the index Person[name]",
      "Reads every City",
    ]);
  });
});

it("a plan that the lab can't read stays a text", () => {
  expect(stagesOf({ text: "Something new", steps: [] })).toEqual([]);
});
