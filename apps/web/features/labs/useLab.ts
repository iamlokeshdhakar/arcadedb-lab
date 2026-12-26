"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, Client, Mode, Outcome, Recording, Scenario, SessionView } from "@lab/lab-schema";
import { api, LabProblem } from "./client";

export interface Problem {
  kind: LabProblem["problem"];
  message: string;
}

export interface Statement {
  language: Scenario["steps"][number]["language"];
  mode: Mode;
  statement: string;
  parameters?: Record<string, unknown>;
  database?: string;
  client?: Client | null;
  /** Runs in place of the statement. */
  action?: Action | null;
}

const asProblem = (error: unknown): Problem =>
  error instanceof LabProblem
    ? { kind: error.problem, message: error.message }
    : { kind: "failed", message: "Something went wrong in this page. Reload it." };

/**
 * The learner's database, and the recorded runs for when there is none.
 * Everything a lab shows as live goes through here. With given recordings, no database is asked for at all.
 */
export function useLab(lab: string, scenario: Scenario, given?: Recording[]) {
  const [session, setSession] = useState<SessionView | undefined>();
  /** Null until the runner has answered for the first time. */
  const [available, setAvailable] = useState<boolean | null>(given ? false : null);
  const [reason, setReason] = useState<string | null>(null);
  /** There was no free place. The recorded run shows until the learner tries again. */
  const [full, setFull] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState<"starting" | "running" | null>(null);
  const [recordings, setRecordings] = useState<Recording[] | null>(given ?? null);
  /** Rounds that ran before this page was opened, so nobody knows here what was done in them. */
  const [met, setMet] = useState<string[]>([]);
  /** Counts every change of data, so that views know when to read again. */
  const [change, setChange] = useState(0);
  const current = useRef(session);

  const keep = useCallback((view: SessionView | undefined) => {
    current.current = view;
    setSession(view);
  }, []);

  const look = useCallback(async () => {
    setFull(false);
    setProblem(null);
    try {
      const { problem: found } = await api.health();
      setAvailable(found === null);
      setReason(found);
      if (found === null) {
        const [view] = await api.sessions();
        if (view && current.current?.round !== view.round) setMet((rounds) => [...rounds, view.round]);
        keep(view);
      }
    } catch (error) {
      setAvailable(false);
      setReason(asProblem(error).message);
    }
  }, [keep]);

  const asks = given === undefined;
  useEffect(() => {
    if (!asks) return;
    // Reads from the runner, which lives outside of React.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void look();
  }, [asks, look]);

  useEffect(() => {
    if ((available !== false && !full) || recordings) return;
    api.recordings(lab).then(setRecordings, () => setRecordings([]));
  }, [available, full, lab, recordings]);

  const fail = useCallback(
    (error: unknown) => {
      const found = asProblem(error);
      setProblem(found);
      if (found.kind === "session-over") keep(undefined);
      if (found.kind === "other-tab") void look();
      if (found.kind === "no-capacity") setFull(true);
      if (found.kind === "runner-missing" || found.kind === "engine-missing") {
        keep(undefined);
        setAvailable(false);
        setReason(found.message);
      }
    },
    [keep, look],
  );

  /** Starts a database with the first data of the scenario, or loads that data into the one that runs. */
  const load = useCallback(async (): Promise<SessionView | null> => {
    setProblem(null);
    setBusy("starting");
    try {
      const view = await api.start(scenario.id);
      keep(view);
      setChange((count) => count + 1);
      return view;
    } catch (error) {
      fail(error);
      return null;
    } finally {
      setBusy(null);
    }
  }, [fail, keep, scenario.id]);

  const run = useCallback(
    async (statement: Statement): Promise<Outcome | null> => {
      const held = current.current;
      const view = held?.scenario === scenario.id ? held : await load();
      if (!view) return null;
      setProblem(null);
      setBusy("running");
      try {
        const { database, parameters, action, client, ...rest } = statement;
        const base = {
          round: view.round,
          database: database && view.databases.includes(database) ? database : (view.databases[0] ?? "lab"),
          ...(client && { client }),
        };
        const outcome = action
          ? await api.act(view.id, { ...base, action })
          : await api.execute(view.id, { ...rest, ...base, parameters: (parameters ?? {}) as never });
        if (outcome.session) keep(outcome.session);
        setChange((count) => count + 1);
        return outcome;
      } catch (error) {
        fail(error);
        return null;
      } finally {
        setBusy(null);
      }
    },
    [fail, keep, load, scenario.id],
  );

  const end = useCallback(async () => {
    const view = current.current;
    if (!view) return;
    keep(undefined);
    await api.end(view.id).catch(() => undefined);
  }, [keep]);

  /** For actions of one lab, such as creating a database. */
  const act = useCallback(
    async (action: (view: SessionView) => Promise<SessionView>) => {
      const view = current.current;
      if (!view) return;
      setProblem(null);
      setBusy("running");
      try {
        keep(await action(view));
        setChange((count) => count + 1);
      } catch (error) {
        fail(error);
      } finally {
        setBusy(null);
      }
    },
    [fail, keep],
  );

  const recording = recordings?.find((found) => found.scenario === scenario.id);
  return {
    scenario,
    /** The session, once it holds this scenario. */
    session: session?.scenario === scenario.id ? session : undefined,
    /** A session that still holds another scenario. */
    other: session && session.scenario !== scenario.id ? session : undefined,
    /** The session was there before the page. */
    met: session !== undefined && met.includes(session.round),
    /** Still open while the recorded runs are on their way, so that nobody reads that there are none. */
    available: available === false && !recordings ? null : available,
    reason,
    full,
    problem,
    busy,
    recording,
    change,
    load,
    run,
    end,
    act,
    fail,
    look,
  };
}
