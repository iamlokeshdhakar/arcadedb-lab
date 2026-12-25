import type { AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { works, type ActRequest, type Outcome, type SessionView, type Work } from "@lab/lab-schema";
import { DockerDriver } from "../../src/docker.ts";
import { Registry } from "../../src/registry.ts";
import { createRunner } from "../../src/server.ts";
import type { Session } from "../../src/session.ts";
import { empty, inside, open, say, works as answers } from "./help.ts";

const measure = (session: Session, work: Work, at: number[]) =>
  session.act({ round: session.view().round, database: "lab", action: { do: "measure", work, at } });
const typesOf = async (session: Session) => (await say(session, "SELECT name FROM schema:types")).rows;
const pipes = async (session: Session) =>
  Number(await inside(session, "ps -ef | grep -c '[n]c 127.0.0.1 2480'"));

describe("a measurement", () => {
  let session: Session;
  beforeAll(async () => {
    session = await open();
  });
  afterAll(() => session.close());

  it("at its largest ends in time, and leaves no data and no connection behind", async () => {
    for (const work of ["scan", "uneven", "store", "crowd"] as const) {
      const { most } = works[work];
      const { ok, failure, measured, milliseconds } = await measure(session, work, [most]);
      expect(failure, work).toBeNull();
      expect(ok).toBe(true);
      expect(measured?.points.map(({ at }) => at)).toEqual([most]);
      expect(milliseconds, work).toBeLessThan(40_000);
      expect(await typesOf(session), work).toEqual([]);
    }
    // ArcadeDB closes what is left of them after 30 seconds.
    await expect.poll(() => pipes(session), { timeout: 40_000, interval: 1000 }).toBeLessThanOrEqual(1);
  }, 170_000);

  it("again and again doesn't fill the space of the databases", async () => {
    const used = async () => Number((await inside(session, "df -m /lab | tail -1")).trim().split(/\s+/)[2]);
    for (let count = 0; count < 4; count++)
      expect((await measure(session, "store", [1000, 999, 998, 997])).ok).toBe(true);
    expect(await used()).toBeLessThan(150);
    expect(await answers(session)).toBe(true);
  }, 120_000);

  it("runs alone on this computer, also when another learner asks", async () => {
    const other = await open();
    try {
      const [first, second] = await Promise.allSettled([
        measure(session, "crowd", [1]),
        sleep(300).then(() => measure(other, "crowd", [1])),
      ]);
      expect(first.status).toBe("fulfilled");
      expect(second).toMatchObject({ status: "rejected", reason: { problem: "busy" } });
      expect((await measure(other, "crowd", [1])).ok).toBe(true);
    } finally {
      await other.close();
    }
  });

  it("leaves the learner's own data alone, and says so when ArcadeDB is stopped", async () => {
    await say(session, "CREATE DOCUMENT TYPE Mine");
    await measure(session, "lookup", [100]);
    expect(await typesOf(session)).toEqual([{ name: "Mine" }]);
    const { round } = session.view();
    const kill: ActRequest = { round, database: "lab", action: { do: "kill" } };
    await session.act(kill);
    await expect(measure(session, "scan", [100])).rejects.toMatchObject({ problem: "bad-request" });
    await session.act({ ...kill, action: { do: "start" } });
    expect((await measure(session, "scan", [100])).ok).toBe(true);
  });
});

it("a page can ask for the prepared measurements only, and within their limits", async () => {
  const driver = new DockerDriver();
  const registry = new Registry(driver);
  const runner = createRunner({ registry, driver, token: "token", scenarios: () => [empty] });
  await new Promise<void>((done) => runner.listen(0, "127.0.0.1", done));
  const { port } = runner.address() as AddressInfo;
  const post = async (path: string, body: unknown, owner = "a".repeat(40)) => {
    const response = await fetch(`http://127.0.0.1:${port}/${path}`, {
      method: "POST",
      headers: { authorization: "Bearer token", "x-lab-learner": owner },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json()) as unknown };
  };
  try {
    const { id, round } = (await post("sessions", { scenario: "empty" })).body as SessionView;
    const act = (action: unknown, owner?: string) =>
      post(`sessions/${id}/act`, { round, database: "lab", action }, owner);
    for (const action of [
      { do: "measure", work: "scan", at: [100_001] },
      { do: "measure", work: "crowd", at: [17] },
      { do: "measure", work: "store", at: [1e9] },
      { do: "measure", work: "scan", at: [100, 200, 300, 400, 500] },
      { do: "measure", work: "scan", at: ["100; DROP DATABASE lab"] },
      { do: "measure", work: "scan`", at: [100] },
      { do: "measure", work: "scan", at: [100], statement: "DROP DATABASE lab" },
      { do: "write", at: "A" },
      { do: "stop", at: "A" },
    ]) {
      expect((await act(action)).status, JSON.stringify(action)).toBe(400);
    }
    const good = { do: "measure", work: "scan", at: [100] };
    expect((await act(good, "b".repeat(40))).status).toBe(404);
    const { status, body } = await act(good);
    expect(status).toBe(200);
    const told = JSON.stringify(body);
    expect((body as Outcome).measured?.points).toHaveLength(1);
    expect(told).not.toMatch(/password|authorization|Bearer/i);
  } finally {
    runner.close();
    await registry.endAll();
  }
});

it("a learner who reads for a while can go on", async () => {
  const session = await open();
  try {
    expect(await answers(session)).toBe(true);
    // ArcadeDB closes a connection that rests for 30 seconds.
    await sleep(36_000);
    expect(await answers(session)).toBe(true);
  } finally {
    await session.close();
  }
});
