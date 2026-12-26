"use client";

import { useId, useState } from "react";
import { fateOf, lostIn, placesOf, type Cut, type Flush, type Place } from "@lab/lab-schema";
import { Pill } from "@/components/ui/Pill";
import frame from "../frame/Frame.module.css";
import styles from "./Storage.module.css";

const flushes: Record<Flush, string> = {
  0: "0, never force the log (default outside production mode)",
  1: "1, force its data at each commit",
  2: "2, force its data and the file’s details",
};

const places: { id: Place; name: string }[] = [
  { id: "memory", name: "Memory of ArcadeDB" },
  { id: "system", name: "Memory of the operating system" },
  { id: "disk", name: "Disk" },
];

const cuts: { id: Cut; name: string }[] = [
  { id: "kill", name: "The process is killed" },
  { id: "power", name: "The power fails" },
];

const fates = {
  there: "The change is there after the next start.",
  unsure: "The change may be gone, and the client was told that it is stored.",
};

/** What a crash right after a commit can take away. This is a model, and no database takes part. */
export function PowerFailure() {
  const [flush, setFlush] = useState<Flush>(0);
  const id = useId();
  const held = placesOf(flush);
  return (
    <section className={styles.power} aria-labelledby={id}>
      <div className={frame.now}>
        <Pill icon="model" tone="mustard">
          Simulation
        </Pill>
        <p>No database takes part here. The lab can’t cut your power.</p>
      </div>
      <h2 id={id}>
        If the power fails. <span>That is worse than a killed process.</span>
      </h2>
      <p>
        A commit was just answered. The log holds the change, and the page with the record follows later. One
        setting decides how far the log has come.
      </p>
      <label className={styles.setting}>
        arcadedb.txWalFlush
        <select value={flush} onChange={(event) => setFlush(Number(event.target.value) as Flush)}>
          {([0, 1, 2] as const).map((value) => (
            <option key={value} value={value}>
              {flushes[value]}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.cuts} role="status">
        {cuts.map(({ id: cut, name }) => {
          const fate = fateOf(cut, flush);
          return (
            <div key={cut} className={styles.cut}>
              <h3>{name}</h3>
              <dl>
                {places.map((place) => {
                  const lost = lostIn(cut).includes(place.id);
                  const things = (["log", "page"] as const).filter((thing) => held[thing] === place.id);
                  return (
                    <div key={place.id} data-lost={lost || undefined}>
                      <dt>
                        {place.name}
                        {lost ? <span>, lost</span> : null}
                      </dt>
                      <dd>
                        {things.length === 0
                          ? "nothing"
                          : things.map((thing) => <span key={thing}>{thing}</span>)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <p data-fate={fate}>
                <strong>{fates[fate]}</strong>
              </p>
            </div>
          );
        })}
      </div>
      <p className={frame.hint}>
        With 1 or 2, each commit waits for the disk, so writing gets slower. The simulation follows the source
        code. We killed real processes, but never cut the power.
      </p>
    </section>
  );
}
