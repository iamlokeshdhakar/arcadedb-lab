import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "@lab/content-schema/node";
import { statementGroups } from "@/features/reference/statements";

describe("the statements to copy", () => {
  const { examples, lessons, runs } = loadContent(resolve(import.meta.dirname, "../../../content"));
  const entries = statementGroups.flatMap((group) => group.entries);

  it("are examples of a lesson that ran", () => {
    const taught = new Set([...lessons.values()].flatMap((lesson) => lesson.examples));
    const ran = new Set([...runs.values()].filter((run) => run.result === "pass").map((run) => run.example));
    for (const { example } of entries) {
      expect(examples.get(example)?.outcome, example).not.toBe("error");
      expect(taught.has(example), example).toBe(true);
      expect(ran.has(example), example).toBe(true);
    }
  });

  it("stand there once each", () => {
    expect(new Set(entries.map(({ example }) => example)).size).toBe(entries.length);
    expect(new Set(entries.map(({ task }) => task)).size).toBe(entries.length);
  });
});
