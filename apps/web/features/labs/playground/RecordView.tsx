"use client";

import { useEffect, useState } from "react";
import type { Row } from "@lab/lab-schema";
import { api } from "../client";
import frame from "../frame/Frame.module.css";
import type { Workbench } from "../frame/useWorkbench";

interface RecordViewProps {
  bench: Workbench;
  rid: string;
  onClose: () => void;
}

/** One record, read by its id. */
export function RecordView({ bench, rid, onClose }: RecordViewProps) {
  const { session, change, busy, fail } = bench.state;
  const { database } = bench;
  const [found, setFound] = useState<Row | null | undefined>(undefined);
  const [id, round] = [session?.id, session?.round];
  useEffect(() => {
    if (!id || !round || busy) return;
    let current = true;
    api.execute(id, { round, database, language: "sql", statement: `SELECT FROM ${rid}` }).then(
      (outcome) => current && setFound(outcome.rows[0] ?? null),
      (error: unknown) => current && fail(error),
    );
    return () => {
      current = false;
    };
  }, [id, round, database, rid, change, busy, fail]);
  const [bucket = "", position = ""] = rid.slice(1).split(":");
  return (
    <section className={frame.panel} aria-label={`Record ${rid}`}>
      <div className={frame.answerHead}>
        <h3>Record {rid}</h3>
        <button type="button" className={frame.plain} onClick={onClose}>
          Close
        </button>
      </div>
      <p>
        Bucket {bucket}, position {position}.
      </p>
      {found === undefined ? null : found === null ? (
        <p>There is no record at this id now.</p>
      ) : (
        <pre className={frame.raw} tabIndex={0} role="group" aria-label={`Record ${rid} as JSON`}>
          {JSON.stringify(found, null, 2)}
        </pre>
      )}
    </section>
  );
}
