import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  refused,
  startOf,
  step,
  type Action,
  type Client,
  type Isolation,
  type Move,
  type Transactions,
} from "@lab/lab-schema";
import type { Session } from "../../src/session.ts";
import { empty, open, say } from "./help.ts";

/** The same numbers in every run, so that a failure can be repeated. */
function dice(seed: number) {
  let state = seed;
  return (sides: number) => {
    state = (state * 1_103_515_245 + 12_345) & 0x7fffffff;
    return (state >> 8) % sides;
  };
}

const names = ["Ana", "Ben"];

function chooseMove(state: Transactions, turn: number, roll: (sides: number) => number, value: string): Move {
  const client: Client = roll(2) === 0 ? "A" : "B";
  const record = names[roll(2)] ?? "Ana";
  // The last two moves end what is still open.
  if (turn === 7 && state.clients.A) return { do: "commit", client: "A" };
  if (turn === 8 && state.clients.B) return { do: "commit", client: "B" };
  if (!state.clients[client]) {
    const isolation: Isolation = roll(2) === 0 ? "READ_COMMITTED" : "REPEATABLE_READ";
    return roll(5) < 4 ? { do: "begin", client, isolation } : { do: "write", record, value };
  }
  const kind = roll(10);
  if (kind < 4) return { do: "read", client };
  if (kind < 8) return { do: "write", client, record, value };
  return { do: kind < 9 ? "commit" : "rollback", client };
}

describe("transactions", () => {
  let session: Session;
  beforeAll(async () => {
    session = await open();
  });
  afterAll(() => session.close());

  const base = (client?: Client) => ({
    ...{ round: session.view().round, database: "lab" },
    ...(client && { client }),
  });
  const act = (action: Action, client: Client) => session.act({ ...base(client), action });
  const send = (statement: string, client?: Client) =>
    session.execute({ ...base(client), language: "sql", mode: "run", statement, parameters: {} });

  it("the model of the drawing agrees with 300 random games of two clients", async () => {
    await session.reset(empty);
    await say(session, "CREATE DOCUMENT TYPE A BUCKETS 1");
    for (const name of names) await say(session, `INSERT INTO A SET name = '${name}', v = 0`);
    const roll = dice(7919);
    const verdicts = new Set<string>();
    let value = 0;
    for (let game = 0; game < 300; game++) {
      await say(session, "UPDATE A SET v = 0");
      let state = startOf({ Ana: "0", Ben: "0" });
      const log: string[] = [];
      for (let turn = 0; turn < 9; turn++) {
        const move = chooseMove(state, turn, roll, String(++value));
        const next = step(state, move);
        ({ state } = next);
        log.push(JSON.stringify(move));
        const place = `game ${game}\n${log.join("\n")}`;
        if (move.do === "read") {
          const { rows } = await send("SELECT name, v FROM A", move.client);
          expect(Object.fromEntries(rows.map(({ name, v }) => [name, String(v)])), place).toEqual(next.seen);
        } else if (move.do === "write") {
          expect(
            (await send(`UPDATE A SET v = ${move.value} WHERE name = '${move.record}'`, move.client)).ok,
          ).toBe(true);
        } else {
          const action: Action =
            move.do === "begin" ? { do: "begin", isolation: move.isolation } : { do: move.do };
          const { ok } = await act(action, move.client);
          expect(ok, `${place}\n${next.verdict}`).toBe(!refused(next.verdict));
          if (next.verdict) verdicts.add(next.verdict);
        }
      }
      for (const client of ["A", "B"] as const)
        if (state.clients[client]) await act({ do: "rollback" }, client);
    }
    // The games met every case that the drawing explains.
    const cases = ["changed-nothing", "same-page", "merged", "refused-same-record"];
    expect([...verdicts].sort()).toEqual([...cases, "refused-old-copy"].sort());
  });

  it("a client has one transaction at a time, and an error ends it", async () => {
    await session.reset(empty);
    await say(session, "CREATE DOCUMENT TYPE A BUCKETS 1");
    const begin: Action = { do: "begin", isolation: "READ_COMMITTED" };
    await act(begin, "A");
    await expect(act(begin, "A")).rejects.toThrow("has an open transaction");
    await expect(act({ do: "commit" }, "B")).rejects.toThrow("no open transaction");
    await send("INSERT INTO A SET n = 1", "A");
    expect((await send("SELECT FROM Nowhere", "A")).ok).toBe(false);
    // The lab knows that it is over, so a new one may begin.
    expect((await act(begin, "A")).ok).toBe(true);
    await act({ do: "rollback" }, "A");
    expect((await say(session, "SELECT FROM A")).rows).toEqual([]);
  });

  it("an open transaction doesn't keep a new scenario from starting", async () => {
    await session.reset(empty);
    await say(session, "CREATE DOCUMENT TYPE A BUCKETS 1");
    await act({ do: "begin", isolation: "READ_COMMITTED" }, "A");
    expect((await send("LOCK TYPE A", "A")).ok).toBe(true);
    const from = Date.now();
    await session.reset(empty);
    expect(Date.now() - from).toBeLessThan(4000);
    expect((await say(session, "SELECT FROM schema:types")).rows).toEqual([]);
  });
});
