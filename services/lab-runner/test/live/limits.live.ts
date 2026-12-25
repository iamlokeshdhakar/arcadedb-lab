import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Session } from "../../src/session.ts";
import { empty, open, say, works } from "./help.ts";

describe("the limits", () => {
  let session: Session;
  beforeAll(async () => {
    session = await open();
  });
  afterAll(() => session.close());

  it("shows 500 rows and says that there are more", async () => {
    await say(session, "CREATE DOCUMENT TYPE P");
    await say(
      session,
      "LET $i = 0; WHILE ($i < 600) { INSERT INTO P SET n = $i; LET $i = $i + 1; }",
      "sqlscript",
    );
    const { rows, cut } = await say(session, "SELECT FROM P");
    expect(rows).toHaveLength(500);
    expect(cut).toBe(true);
  });

  it("short requests wait for each other", async () => {
    const view = session.view();
    const reads = [session.structure("lab"), session.graph("lab"), session.structure("lab")];
    const created = await session.createDatabase(view.round, "second");
    await Promise.all(reads);
    expect(created.databases).toEqual(["lab", "second"]);
    await session.dropDatabase(view.round, "second");
  });

  it("an endless script ends, nothing piles up behind it, and the first data is back", async () => {
    const before = session.view().round;
    const from = Date.now();
    const endless = say(session, "LET $i = 0; WHILE (true) { LET $i = $i + 1; }", "sqlscript");
    await expect(say(session, "SELECT 1")).rejects.toThrow("still running");
    const { failure } = await endless;
    expect(["restarted", "time-limit"]).toContain(failure?.kind);
    expect(Date.now() - from).toBeLessThan(30_000);
    if (failure?.kind === "restarted") expect(session.view().round).not.toBe(before);
    expect(await works(session)).toBe(true);
  });

  it("a full disk stops the writing and not the computer", async () => {
    await session.reset(empty);
    await say(session, "CREATE DOCUMENT TYPE Big");
    const text = "x".repeat(10_000);
    let stopped = "";
    for (let round = 0; round < 40 && !stopped; round++) {
      const { failure } = await say(
        session,
        `LET $i = 0; WHILE ($i < 1000) { INSERT INTO Big SET t = '${text}'; LET $i = $i + 1; }`,
        "sqlscript",
      );
      stopped = failure?.message ?? "";
    }
    expect(stopped).not.toBe("");
    await session.reset(empty);
    expect(await works(session)).toBe(true);
  });

  it("a statement that needs too much memory ends", async () => {
    await say(session, "CREATE DOCUMENT TYPE Q");
    const { failure } = await say(
      session,
      "LET $s = 'xxxxxxxxxxxxxxxx'; LET $i = 0; WHILE ($i < 40) { LET $s = $s + $s; LET $i = $i + 1; } RETURN $s;",
      "sqlscript",
    );
    expect(failure).not.toBeNull();
    expect(await works(session)).toBe(true);
  });
});
