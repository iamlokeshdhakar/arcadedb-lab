import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { replay, shown, startOf, step, type Move, type Transactions } from "../src/index.ts";
import { loadRecordings, loadScenarios } from "../src/node.ts";

const content = resolve(import.meta.dirname, "../../../content");
const scenarios = loadScenarios(content).filter(({ board }) => board);
const recordings = loadRecordings(content, scenarios);

/** Plays moves, and returns the last step. */
function play(moves: Move[]) {
  let state: Transactions = startOf({ Ana: "0", Ben: "0" });
  let last;
  for (const move of moves) {
    last = step(state, move);
    state = last.state;
  }
  if (!last) throw new Error("Nothing was played");
  return last;
}
const begin = (
  client: "A" | "B",
  isolation: "READ_COMMITTED" | "REPEATABLE_READ" = "READ_COMMITTED",
): Move => ({
  ...{ do: "begin", client, isolation },
});
const write = (client: "A" | "B" | undefined, record: string, value: string): Move => ({
  ...{ do: "write", client, record, value },
});

describe("the model agrees with every recorded run", () => {
  it.each(recordings.map((recording) => [recording.scenario, recording] as const))(
    "%s",
    (_, { scenario: id, steps }) => {
      const scenario = scenarios.find((each) => each.id === id);
      if (!scenario?.board) throw new Error("There is no board");
      let followed = 0;
      for (const [index, { after }] of steps.entries()) {
        const done = scenario.steps
          .slice(0, index + 1)
          .map((each, at) => ({ ...each, ok: steps[at]?.ok ?? false }));
        const model = replay(scenario, done);
        if (!model || !after) continue;
        const { page, clients } = model.state;
        const stored = shown(scenario.board, after.stored);
        expect(
          Object.fromEntries(Object.entries(page.records).map(([name, { value }]) => [name, value])),
        ).toEqual(stored);
        const open = after.open.filter(({ over }) => !over).map(({ client }) => client);
        expect(Object.keys(clients).sort()).toEqual(open.sort());
        followed++;
      }
      // It follows each scenario up to the end, or up to a statement that it doesn't know.
      const unknown = scenario.steps.findIndex(({ statement, effect }) => statement && !effect);
      const failed = steps.findIndex(({ ok }, index) => !ok && !scenario.steps[index]?.action);
      const until = [unknown, failed].filter((at) => at >= 0);
      expect(followed).toBeGreaterThanOrEqual(until.length > 0 ? Math.min(...until) : steps.length);
    },
  );
});

describe("the rules", () => {
  it("nobody sees a change before its commit", () => {
    const { seen } = play([begin("A"), write("A", "Ana", "1"), { do: "read" }]);
    expect(seen).toEqual({ Ana: "0", Ben: "0" });
  });

  it("READ_COMMITTED reads the newest page, REPEATABLE_READ keeps the first one", () => {
    const again = (isolation: "READ_COMMITTED" | "REPEATABLE_READ") =>
      play([
        begin("A", isolation),
        { do: "read", client: "A" },
        write(undefined, "Ana", "1"),
        { do: "read", client: "A" },
      ]).seen?.Ana;
    expect(again("READ_COMMITTED")).toBe("1");
    expect(again("REPEATABLE_READ")).toBe("0");
  });

  it("the same record is refused, another one on the page is merged", () => {
    const second = (record: string) =>
      play([
        ...[begin("A"), begin("B"), write("A", "Ana", "1"), write("B", record, "2")],
        ...([
          { do: "commit", client: "A" },
          { do: "commit", client: "B" },
        ] as const),
      ]);
    expect(second("Ana").verdict).toBe("refused-same-record");
    expect(second("Ana").state.page.records.Ana?.value).toBe("1");
    expect(second("Ben").verdict).toBe("merged");
    expect(second("Ben").state.page.records.Ana?.value).toBe("1");
    expect(second("Ben").state.page.records.Ben?.value).toBe("2");
  });

  it("READ_COMMITTED refuses a copy that was read after it had become old", () => {
    const moves: Move[] = [
      ...[begin("A"), write("A", "Ana", "1"), write(undefined, "Ben", "2")],
      ...([
        { do: "read", client: "A" },
        { do: "commit", client: "A" },
      ] as const),
    ];
    expect(play(moves).verdict).toBe("refused-old-copy");
    expect(play([begin("A", "REPEATABLE_READ"), ...moves.slice(1)]).verdict).toBe("merged");
  });

  it("a page that was only read is never compared", () => {
    const moves: Move[] = [
      ...[begin("A", "REPEATABLE_READ"), { do: "read", client: "A" } as const, write(undefined, "Ana", "1")],
      { do: "commit", client: "A" },
    ];
    expect(play(moves).verdict).toBe("changed-nothing");
  });
});

it("stops where ArcadeDB answered in another way than the model", () => {
  const scenario = scenarios.find(({ id }) => id === "nobody-on-call");
  if (!scenario) throw new Error("There is no scenario");
  const done = scenario.steps.map((each) => ({ ...each, ok: true }));
  expect(replay(scenario, done)?.verdict).toBe("merged");
  expect(replay(scenario, [...done.slice(0, -1), { ...done.at(-1), ok: false }])).toBeNull();
});
