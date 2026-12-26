"use client";

import { useId, useState } from "react";
import type { FailureKind, Row } from "@lab/lab-schema";
import { Meta } from "@/components/ui/Text";
import { wordsFor } from "./actions";
import styles from "./Frame.module.css";
import { Plan } from "./Plan";
import type { Answer as AnswerData } from "./useWorkbench";

const titles: Record<FailureKind, string> = {
  statement: "ArcadeDB refused this statement",
  "time-limit": "Stopped after 10 seconds",
  "not-allowed": "The lab doesn’t allow this",
  conflict: "Refused. Somebody else was faster",
  locked: "It waited for a lock, and gave up",
  "transaction-over": "This transaction is over",
  restarted: "The database had to start again",
  "too-large": "The answer was too large",
};

const advice: Partial<Record<FailureKind, string>> = {
  "time-limit": "The limit belongs to the lab. Ask for less, for example with WHERE or LIMIT.",
  "not-allowed": "Statements here work with types and records. Files, settings and users are closed.",
};

const plural = (count: number, word: string) =>
  `${count.toLocaleString("en-US")} ${word}${count === 1 ? "" : "s"}`;

interface AnswerProps {
  answer: AnswerData;
  title?: string;
  /** Opens one record. */
  onRecord?: ((rid: string) => void) | undefined;
}

export function Answer({ answer, title = "Answer", onRecord }: AnswerProps) {
  const { outcome, draft, recordedOn } = answer;
  const { rows, failure, plan, cut } = outcome;
  const [raw, setRaw] = useState(false);
  const heading = useId();
  const action = draft.action ? wordsFor(draft.action) : null;
  return (
    <section className={styles.answer} aria-labelledby={heading}>
      <div className={styles.answerHead}>
        <h3 id={heading}>{failure ? titles[failure.kind] : (action?.done ?? title)}</h3>
        <Meta>
          {recordedOn ? "Recorded" : "Live"}
          {failure || action || (draft.mode !== "run" && rows.length === 0)
            ? ""
            : `, ${plural(rows.length, "row")}`}
          {recordedOn ? "" : `, ${Math.round(outcome.milliseconds)} ms`}
        </Meta>
      </div>
      {failure ? (
        <>
          <p className={styles.message}>{failure.message}</p>
          {advice[failure.kind] ? <p>{advice[failure.kind]}</p> : null}
        </>
      ) : null}
      {plan ? <Plan plan={plan} timed={draft.mode === "profile"} /> : null}
      {!failure && rows.length > 0 ? (
        <>
          {raw ? (
            <pre className={styles.raw} tabIndex={0} role="group" aria-label="Answer as JSON">
              {JSON.stringify(rows, null, 2)}
            </pre>
          ) : (
            <Table rows={rows} onRecord={onRecord} />
          )}
          <button type="button" className={styles.plain} onClick={() => setRaw(!raw)}>
            {raw ? "Show as a table" : "Show as JSON"}
          </button>
        </>
      ) : null}
      {!failure && !action && !plan && rows.length === 0 ? (
        <p>It worked, and there is nothing to show.</p>
      ) : null}
      {cut ? <p>These are the first {rows.length} rows. The lab shows no more.</p> : null}
    </section>
  );
}

const shown = (value: unknown) =>
  value === null || value === undefined ? "" : typeof value === "string" ? value : JSON.stringify(value);

const isRid = (value: unknown): value is string => typeof value === "string" && /^#\d+:\d+$/.test(value);

function Table({ rows, onRecord }: { rows: Row[]; onRecord: AnswerProps["onRecord"] }) {
  // @cat repeats the kind of the type, which the list of types shows.
  const columns = [...new Set(rows.slice(0, 100).flatMap((row) => Object.keys(row)))].filter(
    (name) => name !== "@cat",
  );
  return (
    <div className={styles.table} tabIndex={0} role="group" aria-label="Rows">
      <table>
        <thead>
          <tr>
            {columns.map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {columns.map((name) => {
                const value = row[name];
                return (
                  <td key={name} data-long={shown(value).length > 28 || undefined}>
                    {onRecord && isRid(value) ? (
                      <button type="button" onClick={() => onRecord(value)}>
                        {value}
                      </button>
                    ) : (
                      shown(value)
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
