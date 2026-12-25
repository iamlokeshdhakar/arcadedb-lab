import { describe, expect, it } from "vitest";
import { sqlName, sqlText, walkStatement } from "../src/index.ts";

describe("statements the lab writes", () => {
  it("keeps a value inside its quotes", () => {
    expect(sqlText("O'Neil")).toBe("'O\\'Neil'");
    expect(sqlText("\\' OR 1=1 --")).toBe("'\\\\\\' OR 1=1 --'");
  });

  it("keeps a name inside its backticks", () => {
    expect(sqlName("City")).toBe("City");
    expect(sqlName("a` b")).toBe("`a b`");
  });

  it("starts a walk only at a record id or a name", () => {
    const walk = { direction: "out", edge: "Knows", depth: 2 } as const;
    expect(walkStatement(walk, "#1:0")).toContain("TRAVERSE out('Knows') FROM #1:0");
    expect(() => walkStatement(walk, "#1:0; DELETE FROM V")).toThrow("not a record id");
    expect(walkStatement(walk, { type: "Person", name: "O'Neil" })).toContain("name = 'O\\'Neil'");
  });
});
