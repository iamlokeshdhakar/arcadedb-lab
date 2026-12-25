import { describe, expect, it } from "vitest";
import { actionSchema, follows, generator, quantile, workNames, works } from "../src/index.ts";

describe("what a page may ask the lab to measure", () => {
  const ask = (work: string, at: unknown) => actionSchema.safeParse({ do: "measure", work, at }).success;

  it("each measurement, up to its limits", () => {
    for (const work of workNames) {
      const { least, most } = works[work];
      expect(ask(work, [least, most]), work).toBe(true);
      for (const at of [least - 1, most + 1, least + 0.5, -most, Number.NaN, Infinity, `${least}`, null])
        expect(ask(work, [at]), `${work} ${String(at)}`).toBe(false);
    }
  });

  it("four values at the most, no other work and no statement", () => {
    expect(ask("scan", [])).toBe(false);
    expect(ask("scan", [100, 200, 300, 400, 500])).toBe(false);
    expect(ask("DROP TYPE Book", [100])).toBe(false);
    expect(ask("constructor", [1])).toBe(false);
    const more = { do: "measure", work: "scan", at: [100], statement: "SELECT 1" };
    expect(actionSchema.safeParse(more).success).toBe(false);
  });
});

it("gives everybody the same data", () => {
  expect(follows(100, 50, true, 7)).toEqual(follows(100, 50, true, 7));
  expect(follows(100, 50, true, 7)).not.toEqual(follows(100, 50, true, 8));
  const random = generator(1);
  const numbers = Array.from({ length: 10_000 }, random);
  expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...numbers)).toBeLessThan(1);
  expect(numbers.reduce((sum, value) => sum + value) / numbers.length).toBeCloseTo(0.5, 1);
});

it("an uneven graph has as many follows and a few stars", () => {
  const top = (uneven: boolean) => {
    const edges = follows(1_000, 20_000, uneven, 2612);
    expect(edges).toHaveLength(20_000);
    const count = new Map<number, number>();
    for (const [who, whom] of edges) {
      expect(Math.min(who, whom)).toBeGreaterThanOrEqual(0);
      expect(Math.max(who, whom)).toBeLessThan(1_000);
      count.set(whom, (count.get(whom) ?? 0) + 1);
    }
    return Math.max(...count.values());
  };
  expect(top(false)).toBeLessThan(60);
  expect(top(true)).toBeGreaterThan(2_000);
});

it("finds the middle and the end of a list of times", () => {
  expect(quantile([5, 1, 3], 0.5)).toBe(3);
  expect(quantile([4, 1, 2, 3], 0.5)).toBe(2);
  expect(quantile([1, 2, 3], 1)).toBe(3);
  expect(quantile([], 0.5)).toBe(0);
});
