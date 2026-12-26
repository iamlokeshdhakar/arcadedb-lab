import {
  replay,
  shown,
  type After,
  type Board as BoardOf,
  type Client,
  type PageState,
  type Replay,
  type Verdict,
} from "@lab/lab-schema";
import { OutlineButton } from "@/components/ui/Actions";
import { Pill } from "@/components/ui/Pill";
import frame from "../frame/Frame.module.css";
import type { Draft, Workbench } from "../frame/useWorkbench";
import styles from "./Transactions.module.css";

const verdicts: Record<Verdict, string> = {
  "changed-nothing": "This transaction had changed nothing.",
  "same-page": "Nobody else had changed anything meanwhile, so the change went in.",
  merged: "Somebody else had changed another record meanwhile. Both changes stay.",
  "refused-same-record": "Somebody else had changed the same record meanwhile. So nothing went in.",
  "refused-old-copy":
    "Somebody else had changed the data, and this transaction read from its old copy after that. So nothing went in.",
};

/** What stands in the database, and what each client holds. */
export function Board({ bench, clients }: { bench: Workbench; clients: Client[] }) {
  const { scenario, answer, recorded, runs } = bench;
  const { board } = scenario;
  if (!board) return null;
  const last = runs.at(-1);
  const after = recorded ? answer?.outcome.after : last?.after;
  const stored = after ? shown(board, after.stored) : board.start;
  // A recorded run has each step as it is written, also when the reader opens them in another order.
  const steps = recorded
    ? scenario.steps
        .slice(0, (answer?.step ?? -1) + 1)
        .map((step, index) => ({ ...step, ok: bench.state.recording?.steps[index]?.ok ?? false }))
    : runs.map(({ step, ok, draft }) => {
        const written = step === null ? undefined : scenario.steps[step];
        const { client, action, statement } = draft;
        return {
          ...(written ?? { statement, ...(client && { client }), ...(action && { action }) }),
          ok,
        };
      });
  // After a reload of the page, the database can hold more than the first data.
  const met = bench.state.met && !recorded;
  if (met && !after) {
    return (
      <div className={frame.empty}>
        <p>The database still runs, with what you did before. Take a step, or start over.</p>
      </div>
    );
  }
  const model = met ? null : replay(scenario, steps);
  const follows = model !== null && agrees(model.state.page, stored);
  return (
    <section className={frame.picture} aria-label="What each one sees">
      <div className={styles.stored}>
        <div className={frame.answerHead}>
          <h3>Stored, for everybody</h3>
        </div>
        <Records board={board} values={stored} />
      </div>
      <ul className={styles.clients}>
        {clients.map((client) => (
          <ClientCard
            key={client}
            {...{ bench, client, board }}
            last={(recorded ? answer?.draft : last?.draft)?.client === client}
            open={after?.open.find((entry) => entry.client === client)}
            model={follows ? model : null}
          />
        ))}
      </ul>
      {follows && model.verdict ? <p role="status">{verdicts[model.verdict]}</p> : null}
      <p className={styles.caption}>
        {follows
          ? "The stored values are real. The copies are a drawing by the rules below."
          : "All of this is real. The copies are not drawn here."}
      </p>
      {follows ? <Rules /> : null}
    </section>
  );
}

const agrees = (page: PageState, stored: Record<string, string>) =>
  JSON.stringify(Object.entries(page.records).map(([name, { value }]) => [name, value])) ===
  JSON.stringify(Object.entries(stored));

interface RecordsProps {
  board: BoardOf;
  values: Record<string, string>;
  changed?: string[];
}

function Records({ board, values, changed = [] }: RecordsProps) {
  const entries = Object.entries(values);
  if (entries.length === 0) return <p>No records yet.</p>;
  return (
    <dl className={styles.records}>
      {entries.map(([name, value]) => (
        <div key={name} data-changed={changed.includes(name) || undefined}>
          <dt>{name}</dt>
          <dd>
            {board.value} {value}
            {changed.includes(name) ? <span className="visually-hidden"> (changed here)</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface ClientCardProps {
  bench: Workbench;
  client: Client;
  board: BoardOf;
  /** It did the last step. */
  last: boolean;
  open: After["open"][number] | undefined;
  model: Replay | null;
}

function ClientCard({ bench, client, board, last, open, model }: ClientCardProps) {
  const { state, recorded } = bench;
  const own = model?.state.clients[client];
  const old = own?.held && model && own.held.version < model.state.page.version;
  const live = state.session !== undefined && !recorded;
  const act = (action: Draft["action"]) => () =>
    void bench.run({ language: "sql", mode: "run", statement: "", parameters: "", client, action });
  const idle = state.busy === null;
  return (
    <li className={styles.client} data-open={(open && !open.over) || undefined}>
      <h3>
        Client {client}
        {last ? <span className={styles.last}> did the last step</span> : null}
      </h3>
      {open ? (
        <Pill icon={open.over ? "close" : "planned"}>
          {open.over ? "Ended by ArcadeDB" : `Open, ${open.isolation}`}
        </Pill>
      ) : (
        <p>No transaction</p>
      )}
      {open && !open.over && model ? (
        own?.held ? (
          <>
            <p>Its own copy{old ? ". What is stored has changed since." : ""}</p>
            <Records
              board={board}
              values={Object.fromEntries(
                Object.entries(own.held.records).map(([name, { value }]) => [name, value]),
              )}
              changed={own.written}
            />
          </>
        ) : (
          <p>No copy. It reads what is stored.</p>
        )
      ) : null}
      {live ? (
        <div className={styles.free}>
          {open && !open.over ? (
            <>
              <OutlineButton disabled={!idle} onClick={act({ do: "commit" })}>
                Commit
              </OutlineButton>
              <OutlineButton disabled={!idle} onClick={act({ do: "rollback" })}>
                Roll back
              </OutlineButton>
            </>
          ) : (
            <OutlineButton
              disabled={!idle}
              onClick={act({ do: "begin", isolation: open?.isolation ?? "READ_COMMITTED" })}
            >
              Begin
            </OutlineButton>
          )}
        </div>
      ) : null}
    </li>
  );
}

function Rules() {
  return (
    <details className={styles.rules}>
      <summary>The rules of the drawing</summary>
      <ul>
        <li>READ_COMMITTED reads what is stored now, each time. REPEATABLE_READ keeps what it has read.</li>
        <li>The first change makes a copy for this transaction alone.</li>
        <li>
          At the commit, ArcadeDB compares the records that were changed, and never the ones that were only
          read.
        </li>
        <li>The copy holds all records, because they are few. With more data it holds a part of them.</li>
      </ul>
    </details>
  );
}
