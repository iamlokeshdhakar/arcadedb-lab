import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  generator,
  happen,
  majority,
  newCluster,
  serverNames,
  type Cluster,
  type ClusterEvent,
  type Reply,
} from "../src/index.ts";
import { loadScenarios } from "../src/node.ts";

const content = resolve(import.meta.dirname, "../../../content");
const scenarios = loadScenarios(content).filter(({ lab }) => lab === "cluster-simulator");

const run = (events: ClusterEvent[], quorum: Cluster["quorum"] = "majority") => {
  let cluster = newCluster(quorum);
  const replies: (Reply | null)[] = [];
  for (const event of events) {
    const next = happen(cluster, event);
    cluster = next.cluster;
    replies.push(next.reply);
  }
  return { cluster, replies, last: replies.at(-1) };
};

it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))(
  "%s goes as it says",
  (_, scenario) => {
    const events = scenario.steps.flatMap(({ cluster }) => (cluster ? [cluster] : []));
    expect(events).toHaveLength(scenario.steps.length);
    const { replies } = run(events, scenario.quorum);
    for (const [at, { title, expect: wanted }] of scenario.steps.entries()) {
      const reply = replies[at];
      if (!wanted.answer) {
        expect(reply, title).toBeNull();
        continue;
      }
      expect(reply?.status ?? "none", title).toBe(wanted.answer.status);
      if (wanted.answer.orders) expect(reply?.orders, title).toEqual(wanted.answer.orders);
    }
  },
);

describe("what a cluster must never do", () => {
  const kinds = ["write", "read", "stop", "start", "cut", "join", "write-and-die"] as const;
  const games = Array.from({ length: 400 }, (_, seed) => seed);

  /** Every rule that a move breaks. */
  function broken(before: Cluster, event: ClusterEvent, after: Cluster, reply: Reply | null): string[] {
    const { servers, confirmed } = after;
    const connected = servers.filter(({ up, cut }) => up && !cut);
    const leaders = connected.length >= majority ? connected.filter(({ leads }) => leads) : [];
    const sure = event.do === "read" && event.level === "linearizable" && reply?.status === 200;
    const rules: [string, boolean][] = [
      ["a confirmed order is lost", before.confirmed.some((order) => !confirmed.includes(order))],
      [
        // Also while they are stopped.
        "a confirmed order is on fewer than two servers",
        confirmed.some(
          (order) =>
            servers.filter(({ log }) => log.some((entry) => entry.order === order)).length < majority,
        ),
      ],
      [
        "two databases differ, as far as both have come",
        servers.some((one) =>
          servers.some(({ log, applied }) =>
            log
              .slice(0, Math.min(one.applied, applied))
              .some(({ order }, at) => one.log[at]?.order !== order),
          ),
        ),
      ],
      [
        "a database holds what nobody confirmed",
        servers.some(({ log, applied }) =>
          log.slice(0, applied).some(({ order }) => !confirmed.includes(order)),
        ),
      ],
      ["a database holds more than its log", servers.some(({ log, applied }) => applied > log.length)],
      ["two servers lead", leaders.length > 1],
      [
        "200 or 409 for an order that isn't confirmed",
        event.do !== "read" &&
          (reply?.status === 200 || reply?.status === 409) &&
          !confirmed.includes(reply.order ?? -1),
      ],
      ["503 for an order that is somewhere", reply?.status === 503 && reply.order !== undefined],
      ["a read that must be sure gave old data", sure && reply.old === true],
    ];
    return rules.flatMap(([rule, isBroken]) => (isBroken ? [rule] : []));
  }

  it("keeps every rule of a cluster in 400 random games", () => {
    const seen = new Set<Reply["status"]>();
    const problems: string[] = [];
    for (const seed of games) {
      const random = generator(seed);
      const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)] as T;
      let cluster = newCluster(seed % 4 === 0 ? "all" : "majority");
      for (let step = 0; step < 25; step++) {
        const kind = pick(kinds);
        const at = pick(serverNames);
        const event = (
          kind === "write-and-die"
            ? { do: kind }
            : kind === "read"
              ? { do: kind, at, level: pick(["plain", "after", "linearizable"] as const) }
              : { do: kind, at }
        ) as ClusterEvent;
        const { cluster: after, reply } = happen(cluster, event);
        for (const rule of broken(cluster, event, after, reply))
          problems.push(`game ${seed}, step ${step}, ${JSON.stringify(event)}: ${rule}`);
        if (reply) seen.add(reply.status);
        cluster = after;
      }
    }
    expect(problems).toEqual([]);
    expect(seen).toEqual(new Set([200, 409, 503, 504, null]));
  });

  it("would notice a broken rule", () => {
    const before = newCluster();
    const after = structuredClone(before);
    for (const server of after.servers) server.leads = true;
    after.confirmed = [];
    expect(broken(before, { do: "cut", at: "A" }, after, null)).toEqual([
      "a confirmed order is lost",
      "a database holds what nobody confirmed",
      "two servers lead",
    ]);
  });
});

it("a 504 can end both ways", () => {
  const { cluster: kept } = run([
    { do: "stop", at: "B" },
    { do: "stop", at: "C" },
    { do: "write", at: "A" },
    { do: "start", at: "B" },
  ]);
  expect(kept.confirmed).toEqual([1, 2]);
  const { cluster: gone } = run([
    { do: "cut", at: "A" },
    { do: "write", at: "A" },
    { do: "write", at: "B" },
    { do: "join", at: "A" },
  ]);
  expect(gone.confirmed).toEqual([1, 3]);
  expect(gone.servers.every(({ log }) => log.every(({ order }) => order !== 2))).toBe(true);
});

it("a read that must be sure is refused right after the leader is gone, and works once there is a new one", () => {
  const read = { do: "read", at: "B", level: "linearizable" } as const;
  const { replies } = run([{ do: "stop", at: "A" }, read, read]);
  expect(replies.map((reply) => reply?.status)).toEqual([undefined, 503, 200]);
});

it("a write that finds its leader unreachable is refused, and a read of a stopped server has no answer", () => {
  expect(
    run([
      { do: "cut", at: "A" },
      { do: "write", at: "B" },
    ]).last,
  ).toMatchObject({ status: 503 });
  expect(
    run([
      { do: "stop", at: "C" },
      { do: "read", at: "C", level: "plain" },
    ]).last?.status,
  ).toBeNull();
});
