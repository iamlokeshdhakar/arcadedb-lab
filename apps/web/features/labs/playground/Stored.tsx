"use client";

import { useState } from "react";
import type { Structure } from "@lab/lab-schema";
import { OutlineButton } from "@/components/ui/Actions";
import { Label } from "@/components/ui/Text";
import { api } from "../client";
import frame from "../frame/Frame.module.css";
import type { Workbench } from "../frame/useWorkbench";
import styles from "./Playground.module.css";

const kinds: Record<string, string> = {
  document: "Document",
  vertex: "Vertex",
  edge: "Edge",
  t: "Time series",
};

const count = (records: number) =>
  `${records.toLocaleString("en-US")} ${records === 1 ? "record" : "records"}`;

/** The database, its types and their buckets, as ArcadeDB describes them. */
export function Stored({ bench, structure }: { bench: Workbench; structure: Structure | null }) {
  const { state, database, setDatabase } = bench;
  const { session, busy, act } = state;
  const [name, setName] = useState("");
  const [dropping, setDropping] = useState(false);
  if (!session) return null;
  const fine = /^[A-Za-z][A-Za-z0-9_]{0,29}$/.test(name) && !session.databases.includes(name);
  return (
    <section className={styles.stored} aria-label="What is stored now">
      <Label as="h2">What is stored now</Label>
      <div className={styles.databases}>
        <label>
          Database
          <select value={database} onChange={(event) => setDatabase(event.target.value)}>
            {session.databases.map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </select>
        </label>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void act((view) => api.createDatabase(view.id, view.round, name)).then(() => {
              setDatabase(name);
              setName("");
            });
          }}
        >
          <label>
            New database
            <input
              value={name}
              maxLength={30}
              autoCapitalize="off"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <OutlineButton type="submit" disabled={!fine || busy !== null || session.databases.length >= 3}>
            Create
          </OutlineButton>
        </form>
        {session.databases.length > 1 ? (
          dropping ? (
            <div className={frame.actions}>
              <span>This deletes {database} with everything in it.</span>
              <OutlineButton
                onClick={() => {
                  setDropping(false);
                  void act((view) => api.dropDatabase(view.id, view.round, database));
                }}
              >
                Yes, drop it
              </OutlineButton>
              <OutlineButton onClick={() => setDropping(false)}>Keep it</OutlineButton>
            </div>
          ) : (
            <OutlineButton disabled={busy !== null} onClick={() => setDropping(true)}>
              Drop {database}
            </OutlineButton>
          )
        ) : null}
      </div>
      {structure && structure.types.length > 0 ? (
        <ul className={styles.types}>
          {structure.types.map((type) => (
            <li key={type.name} className={frame.panel}>
              <div className={frame.answerHead}>
                <h3>{type.name}</h3>
                <span>{kinds[type.kind] ?? type.kind}</span>
              </div>
              <dl>
                {type.buckets.map((bucket) => (
                  <div key={bucket.name}>
                    <dt>Bucket {bucket.id}</dt>
                    <dd>
                      {bucket.name}, {count(bucket.records)}
                    </dd>
                  </div>
                ))}
                {type.buckets.length === 0 ? (
                  <div>
                    <dt>Holds</dt>
                    <dd>{count(type.records)}</dd>
                  </div>
                ) : null}
                {type.properties.length > 0 ? (
                  <div>
                    <dt>Declared</dt>
                    <dd>{type.properties.map((entry) => `${entry.name} ${entry.type}`).join(", ")}</dd>
                  </div>
                ) : null}
                {type.indexes.length > 0 ? (
                  <div>
                    <dt>Index</dt>
                    <dd>
                      {type.indexes
                        .map((entry) => `${entry.name}${entry.unique ? ", unique" : ""}`)
                        .join("; ")}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <p>{structure ? "No types yet. The first step creates one." : "Reading…"}</p>
      )}
    </section>
  );
}
