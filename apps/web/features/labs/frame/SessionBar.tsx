"use client";

import { useEffect, useState } from "react";
import { OutlineButton, PrimaryButton } from "@/components/ui/Actions";
import { Pill } from "@/components/ui/Pill";
import styles from "./Frame.module.css";
import type { Workbench } from "./useWorkbench";

/** Minutes left, read again every 20 seconds. */
function useMinutes(until: string | undefined): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const read = () => setNow(Date.now());
    const first = setTimeout(read);
    const timer = setInterval(read, 20_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [until]);
  return until && now ? Math.max(0, Math.ceil((Date.parse(until) - now) / 60_000)) : null;
}

const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** Says at all times what runs: which mode, which ArcadeDB, for how long. */
export function SessionBar({ bench, hybrid = false }: { bench: Workbench; hybrid?: boolean }) {
  const { state, recorded, version } = bench;
  const { session, other, busy, available, problem } = state;
  const [asking, setAsking] = useState(false);
  const idle = useMinutes(session?.idleUntil);
  const running = session ?? other;

  return (
    <div className={styles.bar}>
      <div className={styles.now}>
        {recorded ? (
          <Pill icon="document" tone="mustard">
            Recorded run, ArcadeDB {version}
          </Pill>
        ) : (
          <Pill icon={hybrid ? "mixed" : "database"} tone="leaf">
            Real ArcadeDB {version}
            {hybrid ? ", with a drawing" : ""}
          </Pill>
        )}
        <p role="status">
          {busy === "starting"
            ? running
              ? "Loading the first data…"
              : "Starting ArcadeDB…"
            : recorded
              ? `This ran on ${day(state.recording?.recordedOn ?? "")}. Nothing runs now.`
              : session?.stopped
                ? "You ended the process. Its files are still there."
                : session
                  ? `Running, for you alone.${idle === null ? "" : ` Ends after ${idle} ${idle === 1 ? "minute" : "minutes"} without use.`}`
                  : other
                    ? "The database still holds another scenario."
                    : available === null
                      ? "Looking for the lab runner…"
                      : "No database yet. Your first run starts one."}
        </p>
      </div>
      {running && !recorded ? (
        <div className={styles.actions}>
          {asking ? (
            <>
              <span>This deletes everything you stored.</span>
              <PrimaryButton
                onClick={() => {
                  setAsking(false);
                  void bench.reset();
                }}
              >
                Yes, start over
              </PrimaryButton>
              <OutlineButton onClick={() => setAsking(false)}>Keep it</OutlineButton>
            </>
          ) : (
            <>
              <OutlineButton disabled={busy !== null} onClick={() => setAsking(true)}>
                {session ? "Start over" : "Load this scenario"}
              </OutlineButton>
              <OutlineButton disabled={busy !== null} onClick={() => void state.end()}>
                End
              </OutlineButton>
            </>
          )}
        </div>
      ) : null}
      {available === false || state.full ? <NoDatabase bench={bench} /> : null}
      {problem && available !== false && !state.full ? (
        <p className={styles.problem} role="alert">
          {problem.message}
        </p>
      ) : null}
    </div>
  );
}

/** Why there is no live database, and what the learner can do instead. */
function NoDatabase({ bench }: { bench: Workbench }) {
  const { state } = bench;
  const [looking, setLooking] = useState(false);
  const again = (
    <OutlineButton
      disabled={looking}
      onClick={async () => {
        setLooking(true);
        await state.look();
        setLooking(false);
      }}
    >
      {state.full ? "Try again" : "Check again"}
    </OutlineButton>
  );
  if (state.full) {
    return (
      <div className={styles.notice} role="alert">
        <p>
          <strong>No live database right now.</strong> {state.problem?.message}{" "}
          {state.recording ? "Until then, the steps show recorded answers." : "The lessons work without it."}
        </p>
        {again}
      </div>
    );
  }
  return (
    <div className={styles.notice}>
      <p>
        {state.recording ? (
          <>
            <strong>You can start right away.</strong> Each step shows what a real ArcadeDB answered when we
            recorded it. To write statements of your own, run the lab live.
          </>
        ) : (
          <>
            <strong>No live database right now.</strong> This scenario has no recorded answers. The lessons
            work without it.
          </>
        )}
      </p>
      <details>
        <summary>How to run it live</summary>
        <ol>
          <li>Install Docker and start it.</li>
          <li>
            In the project folder, type <code>pnpm labs:setup</code>. You need this only once.
          </li>
          <li>
            Type <code>pnpm labs</code> in a second terminal and leave it open. Then check again.
          </li>
        </ol>
        <p>What the app sees now: {state.reason ?? "no lab runner."}</p>
        {again}
      </details>
    </div>
  );
}
