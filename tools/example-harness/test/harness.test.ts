import { describe, expect, it } from "vitest";
import { exampleSchema, type Example } from "@lab/content-schema";
import { matchesRows, matchesText, plainOutput, withoutSecrets } from "../src/compare.ts";
import { sessionsOf } from "../src/plan.ts";
import { statementsOf } from "../src/session.ts";

describe("a comparison", () => {
  it("accepts equal rows in any key order and refuses everything else", () => {
    expect(matchesRows([{ b: 2, a: 1 }], '[{ "a": 1, "b": 2 }]')).toBe(true);
    expect(matchesRows([{ a: 2 }], '[{ "a": 1 }]')).toBe(false);
    expect(matchesRows([{ a: 1 }, { a: 2 }], '[{ "a": 2 }, { "a": 1 }]')).toBe(false);
    expect(matchesRows([{ a: 1, extra: true }], '[{ "a": 1 }]')).toBe(false);
  });

  it("lets only the three dots stand for something else", () => {
    expect(matchesText("HTTP/1.1 204 No Content\nDate: today", "HTTP/1.1 204 No Content\n…")).toBe(true);
    expect(matchesText("HTTP/1.1 500 No", "HTTP/1.1 204 No Content\n…")).toBe(false);
    expect(matchesText("axb", "a.b")).toBe(false);
    expect(matchesText("OK and more", "OK")).toBe(false);
  });

  it("reads a screen the way a person does", () => {
    expect(plainOutput("\u001b[32mINFO\u001b[0m  10%\r 100%\ndone  \n")).toBe(" 100%\ndone".trim());
    expect(plainOutput("*\u0008*\u0008*")).toBe("**");
  });
});

describe("a recorded run", () => {
  it("holds no password, not even as it travels in a request", () => {
    const encoded = Buffer.from("root:s3cret-word").toString("base64");
    const text = withoutSecrets(
      `-u root:s3cret-word\nAuthorization: Basic ${encoded}\n/tmp/x/log`,
      "s3cret-word",
      "/tmp/x",
    );
    expect(text).toBe("-u root:<password>\nAuthorization: Basic <password>\n<folder>/log");
  });
});

describe("a plan", () => {
  const example = (id: string, change: Partial<Example> = {}) =>
    exampleSchema.parse({
      id,
      title: id,
      language: "sql",
      statement: "SELECT 1",
      ...change,
    });
  const plan = (...list: Example[]) =>
    sessionsOf(new Map(list.map((item) => [item.id, item]))).map((chain) => chain.map(({ id }) => id));

  it("runs a chain in order and keeps chains apart", () => {
    expect(
      plan(example("c", { after: "b" }), example("b", { after: "a" }), example("a"), example("x")),
    ).toEqual([["a", "b", "c"], ["x"]]);
  });

  it("leaves out what cannot run here", () => {
    expect(plan(example("a"), example("docker", { notRun: "No Docker" }))).toEqual([["a"]]);
  });

  it("splits statements at the end of a line, never inside one", () => {
    expect(statementsOf("-- note\nSELECT 'a;b' AS x;\nSELECT 2;\n")).toEqual([
      "SELECT 'a;b' AS x",
      "SELECT 2",
    ]);
  });
});
