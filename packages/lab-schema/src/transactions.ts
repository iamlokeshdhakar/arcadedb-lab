import type { Row } from "./api.ts";
import type { Board, Client, Isolation, Scenario, ScenarioStep } from "./scenario.ts";

/**
 * A model of transactions whose records share one page, as in every scenario of the Transaction Simulator.
 * It follows the code (TX-1 to TX-5 of docs/phase-0/05). The runner's tests play random games on it and on a real
 * ArcadeDB, and compare every value that is read and every commit.
 */
export interface PageState {
  /** Counts the commits since the start of the scenario. The page in the file has a count of its own. */
  version: number;
  records: Record<string, { value: string; changed: number }>;
}

export interface ClientState {
  isolation: Isolation;
  /** The page as this transaction holds it. Null while it reads the newest one. */
  held: PageState | null;
  written: string[];
  /** After its first change it read from its own copy, when others had already changed the page. */
  readOld: boolean;
}

export interface Transactions {
  page: PageState;
  clients: Partial<Record<Client, ClientState>>;
}

export type Move =
  | { do: "begin"; client: Client; isolation: Isolation }
  | { do: "read"; client?: Client | undefined }
  | { do: "write"; client?: Client | undefined; record: string; value: string }
  | { do: "commit"; client: Client }
  | { do: "rollback"; client: Client };

export type Verdict =
  | "changed-nothing"
  /** Nobody else changed the page. */
  | "same-page"
  /** Somebody changed other records of the page, so both changes stay. */
  | "merged"
  | "refused-same-record"
  /** Under READ_COMMITTED: it read from its copy again when that was out of date. */
  | "refused-old-copy";

export interface Step {
  state: Transactions;
  /** What the reader or writer sees, by the name of the record. */
  seen: Record<string, string> | null;
  verdict: Verdict | null;
}

export function startOf(records: Record<string, string>): Transactions {
  return {
    page: {
      version: 0,
      records: Object.fromEntries(
        Object.entries(records).map(([name, value]) => [name, { value, changed: 0 }]),
      ),
    },
    clients: {},
  };
}

const values = ({ records }: PageState) =>
  Object.fromEntries(Object.entries(records).map(([name, { value }]) => [name, value]));

const withValue = (page: PageState, record: string, value: string, changed: number): PageState => ({
  ...page,
  records: { ...page.records, [record]: { value, changed } },
});

function judge(page: PageState, { isolation, held, written, readOld }: ClientState): Verdict {
  if (!held || written.length === 0) return "changed-nothing";
  if (held.version === page.version) return "same-page";
  if (written.some((name) => (page.records[name]?.changed ?? 0) > held.version)) return "refused-same-record";
  return isolation === "READ_COMMITTED" && readOld ? "refused-old-copy" : "merged";
}

export const refused = (verdict: Verdict | null) => verdict?.startsWith("refused") === true;

/** One move. A read or a write goes over all records of the type, as `WHERE name = …` without an index does. */
export function step(state: Transactions, move: Move): Step {
  const { page, clients } = state;
  if (move.do === "begin") {
    const fresh: ClientState = { isolation: move.isolation, held: null, written: [], readOld: false };
    return { state: { page, clients: { ...clients, [move.client]: fresh } }, seen: null, verdict: null };
  }
  const own = move.client && clients[move.client];
  if (move.do === "commit" || move.do === "rollback") {
    const { [move.client]: gone, ...others } = clients;
    if (!gone || move.do === "rollback")
      return { state: { page, clients: others }, seen: null, verdict: null };
    const verdict = judge(page, gone);
    const next =
      refused(verdict) || verdict === "changed-nothing"
        ? page
        : gone.written.reduce(
            (now, name) => withValue(now, name, gone.held?.records[name]?.value ?? "", page.version + 1),
            { ...page, version: page.version + 1 },
          );
    return { state: { page: next, clients: others }, seen: null, verdict };
  }
  if (!own || !move.client) {
    if (move.do === "read") return { state, seen: values(page), verdict: null };
    // Without a transaction, a statement is one of its own.
    const next = withValue({ ...page, version: page.version + 1 }, move.record, move.value, page.version + 1);
    return { state: { page: next, clients }, seen: null, verdict: "same-page" };
  }
  const readOld = own.readOld || (own.written.length > 0 && own.held?.version !== page.version);
  const keep = (client: ClientState) => ({ page, clients: { ...clients, [move.client as Client]: client } });
  const view = own.held ?? page;
  if (move.do === "read") {
    const held = own.isolation === "REPEATABLE_READ" ? view : own.held;
    return { state: keep({ ...own, held, readOld }), seen: values(view), verdict: null };
  }
  const held = withValue(view, move.record, move.value, view.records[move.record]?.changed ?? 0);
  const written = [...new Set([...own.written, move.record])];
  return { state: keep({ ...own, held, written, readOld }), seen: null, verdict: null };
}

/** The records of a board by their names, as texts. */
export const shown = (board: Board, rows: Row[]): Record<string, string> =>
  Object.fromEntries(rows.map((row) => [String(row[board.name]), String(row[board.value])]));

type Done = Pick<Partial<ScenarioStep>, "action" | "client" | "effect" | "statement">;

/** The move that a step makes in the model. Null when it makes none, undefined when the model can't follow it. */
function moveOf({ action, client, effect, statement }: Done): Move | null | undefined {
  if (action?.do === "begin") return client && { do: "begin", client, isolation: action.isolation };
  if (action?.do === "commit" || action?.do === "rollback") return client && { do: action.do, client };
  if (effect?.do === "elsewhere") return null;
  return effect ? { ...effect, client } : statement ? undefined : null;
}

export interface Replay {
  state: Transactions;
  /** Of the last thing that was done. */
  verdict: Verdict | null;
}

/**
 * What the model says after a row of steps, or null once it can't follow. That is so after a statement whose effect it
 * doesn't know, and when ArcadeDB answered in another way than the model.
 */
export function replay(scenario: Scenario, done: (Done & { ok: boolean })[]): Replay | null {
  let state = startOf(scenario.board?.start ?? {});
  let verdict: Verdict | null = null;
  for (const each of done) {
    verdict = null;
    const move = moveOf(each);
    if (move === undefined) return null;
    if (move === null) continue;
    if (move.do === "commit" && !state.clients[move.client]) continue;
    const next = step(state, move);
    if (each.ok === refused(next.verdict)) return null;
    ({ state, verdict } = next);
  }
  return { state, verdict };
}
