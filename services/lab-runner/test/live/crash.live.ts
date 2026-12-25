import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Action, Client, Outcome } from "@lab/lab-schema";
import type { Session } from "../../src/session.ts";
import { docker, empty, inside, nameOf, open, say, works } from "./help.ts";

const act = (session: Session, action: Action, client?: Client): Promise<Outcome> =>
  session.act({ round: session.view().round, database: "lab", action, ...(client && { client }) });
const kill: Action = { do: "kill" };

/** A database process that is really killed, and what is left of the data. */
describe("a crash", () => {
  let session: Session;
  beforeAll(async () => {
    session = await open();
  });
  afterAll(() => session.close());

  const names = async () =>
    (await say(session, "SELECT name FROM Note ORDER BY name")).rows.map(({ name }) => String(name));

  it("keeps what was committed and nothing else, ten times in a row", async () => {
    await session.reset(empty);
    await say(session, "CREATE DOCUMENT TYPE Note BUCKETS 1");
    const kept: string[] = [];
    for (let round = 0; round < 10; round++) {
      const name = `kept${round}`;
      expect((await say(session, `INSERT INTO Note SET name = '${name}'`)).ok).toBe(true);
      kept.push(name);
      await act(session, { do: "begin", isolation: "READ_COMMITTED" }, "A");
      const base = { round: session.view().round, database: "lab", client: "A" as const, parameters: {} };
      const lost = `INSERT INTO Note SET name = 'lost${round}'`;
      await session.execute({ ...base, language: "sql", mode: "run", statement: lost });
      const before = await inside(session, "cat /lab/run/pid");
      await act(session, kill);
      expect(session.view().stopped).toBe(true);
      expect(await inside(session, `kill -0 ${before} && echo alive`)).not.toContain("alive");
      await act(session, { do: "start" });
      expect(await inside(session, "cat /lab/run/pid")).not.toBe(before);
      expect(await names()).toEqual([...kept].sort());
    }
    const { recovery } = await session.files("lab");
    expect(recovery.join("\n")).toContain("Recovery of database 'lab' completed");
  });

  it("while it is stopped, files can be read and nothing else works", async () => {
    await session.reset(empty);
    await say(session, "CREATE DOCUMENT TYPE Note BUCKETS 1");
    await say(session, "INSERT INTO Note SET name = 'one'");
    await act(session, kill);
    await expect(say(session, "SELECT 1")).rejects.toThrow("ArcadeDB is stopped");
    await expect(act(session, kill)).rejects.toThrow("stopped already");
    await expect(act(session, { do: "begin", isolation: "READ_COMMITTED" }, "A")).rejects.toThrow("stopped");
    await expect(session.structure("lab")).rejects.toThrow();
    const { stopped, files } = await session.files("lab");
    expect(stopped).toBe(true);
    expect(files.some(({ name }) => name === "database.lck")).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    // Nothing starts it behind the learner's back, and the container goes on.
    expect((await session.files("lab")).stopped).toBe(true);
    expect(await docker("inspect", "--format", "{{.State.Running}}", await nameOf(session))).toBe("true");
    await act(session, { do: "start" });
    await expect(act(session, { do: "start" })).rejects.toThrow("is running");
    expect(await names()).toEqual(["one"]);
  });

  it("another scenario starts from its first data, also after a crash", async () => {
    await act(session, kill);
    await session.reset(empty);
    expect(session.view().stopped).toBe(false);
    expect((await session.files("lab")).recovery).toEqual([]);
    expect(await works(session)).toBe(true);
  });

  it("the kill ends the server of this session only", async () => {
    const other = await open();
    try {
      await act(session, kill);
      expect(await works(other)).toBe(true);
      await act(session, { do: "start" });
      expect(await works(session)).toBe(true);
    } finally {
      await other.close();
    }
  });
});
