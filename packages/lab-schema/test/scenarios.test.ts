import { resolve } from "node:path";
import { expect, it } from "vitest";
import { isSimulated, loadCompared, loadRecordings, loadScenarios, scenarioHash } from "../src/node.ts";

const content = resolve(import.meta.dirname, "../../../content");
const scenarios = loadScenarios(content);
const recordings = loadRecordings(content, scenarios);
const compared = loadCompared(content, scenarios);
const played = scenarios.filter((scenario) => !isSimulated(scenario));

it.each(played.map((scenario) => [scenario.id, scenario] as const))(
  "%s has a recorded run on the ArcadeDB of the labs",
  (_, scenario) => {
    const recording = recordings.find((each) => each.scenario === scenario.id);
    expect(recording?.steps).toHaveLength(scenario.steps.length);
  },
);

it.each(scenarios.filter(isSimulated).map((scenario) => [scenario.id, scenario] as const))(
  "%s went the same way on real servers",
  (_, scenario) => {
    const real = compared.find((each) => each.scenario === scenario.id);
    expect(real?.answers).toHaveLength(scenario.steps.length);
    for (const [at, { title, expect: wanted }] of scenario.steps.entries()) {
      const answer = real?.answers[at];
      if (!wanted.answer) continue;
      expect(answer?.status ?? "none", title).toBe(wanted.answer.status);
      if (wanted.answer.sometimes) expect(answer?.missed, title).toBeGreaterThan(0);
      else if (wanted.answer.orders) expect(answer?.orders, title).toEqual(wanted.answer.orders);
    }
  },
);

it("a measurement in a recorded run says when, where and how", () => {
  const measured = recordings.flatMap(({ steps }) => steps.flatMap((step) => step.measured ?? []));
  expect(measured.length).toBeGreaterThan(0);
  for (const { points, statement, trip, rounds, seed, limits, computer, measuredAt } of measured) {
    expect(new Date(measuredAt).toISOString()).toBe(measuredAt);
    for (const value of [trip, rounds, seed, limits.cpus, limits.heapMb, computer.cpus, computer.memoryGb])
      expect(value).toBeGreaterThan(0);
    for (const text of [statement, computer.system, computer.processor]) expect(text).not.toBe("");
    for (const { median, between, perSecond, cpus, answers } of points) {
      expect(Math.min(median, perSecond, cpus, answers)).toBeGreaterThan(0);
      expect(between[0]).toBeLessThanOrEqual(median);
      expect(between[1]).toBeGreaterThanOrEqual(median);
    }
  }
});

it("a changed statement needs a new recording, a changed word does not", () => {
  const [scenario] = played;
  if (!scenario) throw new Error("There is no scenario");
  const hash = scenarioHash(scenario);
  expect(scenarioHash({ ...scenario, goal: "Other words" })).toBe(hash);
  const [first, ...rest] = scenario.steps;
  if (!first) throw new Error("There is no step");
  const changed = { ...scenario, steps: [{ ...first, statement: "SELECT 2" }, ...rest] };
  expect(scenarioHash(changed)).not.toBe(hash);
  expect(loadRecordings(content, [changed])).toEqual([]);
});
