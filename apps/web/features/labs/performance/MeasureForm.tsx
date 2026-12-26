"use client";

import { useId, useState } from "react";
import { fits, works, type Action } from "@lab/lab-schema";
import { OutlineButton, PrimaryButton } from "@/components/ui/Actions";
import frame from "../frame/Frame.module.css";
import type { Workbench } from "../frame/useWorkbench";
import styles from "./Performance.module.css";

type Measure = Extract<Action, { do: "measure" }>;

/** The prepared measurement of a step, and one value of the learner's own. */
export function MeasureForm({ bench, measure }: { bench: Workbench; measure: Measure }) {
  const { state, recorded, draft } = bench;
  const { knob, least, most } = works[measure.work];
  const [own, setOwn] = useState("");
  const id = useId();
  const busy = state.busy !== null;
  const value = Number(own);
  const fine = own.trim() !== "" && fits(measure.work, value);
  const range = `${least.toLocaleString("en-US")} to ${most.toLocaleString("en-US")}`;
  const verb =
    state.busy === "starting"
      ? "Starting…"
      : busy
        ? "Measuring…"
        : recorded
          ? "Show the recorded numbers"
          : "Measure";
  return (
    <div className={frame.editor}>
      <div className={frame.actions}>
        <PrimaryButton disabled={busy || state.available === null} onClick={() => void bench.run()}>
          {verb}
        </PrimaryButton>
        {recorded ? null : (
          <span role="status">
            {busy ? "Loads data, warms up, then measures three times." : "This can take half a minute."}
          </span>
        )}
      </div>
      {!recorded && state.session ? (
        <form
          className={styles.own}
          onSubmit={(event) => {
            event.preventDefault();
            if (fine && !busy) void bench.run({ ...draft, action: { ...measure, at: [value] } });
          }}
        >
          <label htmlFor={id}>
            {knob}, a number of your own
            <input
              id={id}
              type="text"
              inputMode="numeric"
              value={own}
              aria-invalid={own.trim() !== "" && !fine}
              aria-describedby={`${id}-range`}
              onChange={(event) => setOwn(event.target.value)}
            />
          </label>
          <OutlineButton type="submit" disabled={!fine || busy}>
            Measure it too
          </OutlineButton>
          <span id={`${id}-range`} className={frame.hint}>
            A whole number from {range}.
          </span>
        </form>
      ) : null}
    </div>
  );
}
