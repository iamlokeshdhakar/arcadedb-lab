"use client";

import { useState } from "react";
import {
  walkStatement,
  type Action,
  type After,
  type Client,
  type Compared,
  type Language,
  type Measured,
  type Mode,
  type Outcome,
  type Recording,
  type Scenario,
  type ScenarioStep,
} from "@lab/lab-schema";
import { useLab } from "../useLab";

export interface Draft {
  language: Language;
  mode: Mode;
  statement: string;
  /** Parameters as the learner writes them, in JSON. */
  parameters: string;
  client: Client | null;
  /** For a step that is not a statement. */
  action: Action | null;
}

/** One thing that was done, in the order in which it was done. */
export interface Run {
  /** The step, if it ran as it is written. */
  step: number | null;
  ok: boolean;
  draft: Draft;
  after: After | undefined;
  measured?: Measured | undefined;
}

export interface Answer {
  outcome: Outcome;
  draft: Draft;
  database: string;
  /** The day of a recorded run, or null for a live one. */
  recordedOn: string | null;
  /** The step, if it ran as it is written. */
  step: number | null;
}

export interface LessonLink {
  title: string;
  href: string;
}

export interface LabProps {
  lab: string;
  scenarios: Scenario[];
  /** Written lessons for each scenario. */
  lessons: Record<string, LessonLink[]>;
  /** The ArcadeDB that the labs run. */
  version: string;
  /** The scenario of the address, if it names one. */
  first?: string | undefined;
  /** The recorded runs, on a site that has no live database. */
  recordings?: Recording[];
  /** For a simulation: what real servers answered, and where its rules come from. */
  compared?: Compared[];
  commits?: { code: string; docs: string | null };
}

export function draftOf(step: ScenarioStep): Draft {
  return {
    language: step.language,
    mode: step.mode,
    statement: step.walk ? walkStatement(step.walk, step.walk.from) : (step.statement ?? ""),
    parameters: step.parameters ? JSON.stringify(step.parameters) : "",
    client: step.client ?? null,
    action: step.action ?? null,
  };
}

const same = (one: Draft, two: Draft) => JSON.stringify(one) === JSON.stringify(two);

function parametersOf(text: string): Record<string, unknown> | null {
  if (text.trim() === "") return {};
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** What all labs share: a scenario with its steps, a statement to edit, and the last answer. */
export function useWorkbench({ lab, scenarios, version, first, recordings }: LabProps) {
  const [chosen, setChosen] = useState(first ?? scenarios[0]?.id ?? "");
  const scenario = (scenarios.find(({ id }) => id === chosen) ?? scenarios[0]) as Scenario;
  const state = useLab(lab, scenario, recordings);
  const [position, setPosition] = useState(0);
  const step = (scenario.steps[position] ?? scenario.steps[0]) as ScenarioStep;
  const [draft, setDraft] = useState<Draft>(() => draftOf(step));
  const [answer, setAnswer] = useState<Answer | null>(null);
  /** What ran since the first data was loaded. It counts for one round of the database. */
  const [done, setDone] = useState<{ key: string; runs: Run[] }>({ key: "", runs: [] });
  const [guesses, setGuesses] = useState<Record<string, string>>({});
  const [database, setDatabase] = useState("lab");

  const recorded = (state.available === false || state.full) && state.recording !== undefined;
  const key = `${scenario.id} ${recorded ? "recorded" : (state.session?.id ?? "")}`;
  const parameters = parametersOf(draft.parameters);

  function open(index: number) {
    const next = scenario.steps[index];
    if (!next) return;
    setPosition(index);
    setDraft(draftOf(next));
  }

  function choose(id: string) {
    const next = scenarios.find((candidate) => candidate.id === id);
    if (!next?.steps[0]) return;
    setChosen(id);
    setPosition(0);
    setDraft(draftOf(next.steps[0]));
    setAnswer(null);
    setDatabase("lab");
  }

  async function reset() {
    setAnswer(null);
    setDone({ key: "", runs: [] });
    setDatabase("lab");
    open(0);
    return state.load();
  }

  async function run(given: Draft = draft) {
    const values = parametersOf(given.parameters);
    if (!values || (!given.action && given.statement.trim() === "")) return;
    // Two steps can hold the same statement, so the open one comes first.
    const index = same(draftOf(step), given)
      ? position
      : scenario.steps.findIndex((candidate) => same(draftOf(candidate), given));
    const written = index >= 0 ? index : null;
    let outcome: Outcome | null;
    if (recorded) {
      const kept = written === null ? undefined : state.recording?.steps[written];
      outcome = kept ? { ...kept, milliseconds: 0 } : null;
    } else {
      outcome = await state.run({
        language: given.language,
        mode: given.mode,
        statement: given.statement,
        parameters: values,
        ...{ database, client: given.client, action: given.action },
      });
    }
    if (!outcome) return;
    setAnswer({
      outcome,
      draft: given,
      database,
      recordedOn: recorded ? (state.recording?.recordedOn ?? null) : null,
      step: written,
    });
    const now = recorded ? key : `${scenario.id} ${outcome.session?.id ?? ""}`;
    const again = outcome.failure?.kind === "restarted" || outcome.failure?.kind === "too-large";
    setDone((before) => ({
      key: now,
      runs: again
        ? []
        : [
            ...(before.key === now ? before.runs : []),
            { step: written, ok: outcome.ok, draft: given, after: outcome.after, measured: outcome.measured },
          ],
    }));
  }

  const runs = done.key === key ? done.runs : [];
  return {
    state,
    version,
    scenarios,
    scenario,
    position,
    step,
    open,
    choose,
    reset,
    run,
    draft,
    setDraft,
    /** False while the text of the parameters is not an object in JSON. */
    parametersFine: parameters !== null,
    answer,
    recorded,
    runs,
    done: runs.flatMap(({ step }) => (step === null ? [] : [step])),
    guess: guesses[`${scenario.id} ${position}`],
    setGuess: (guess: string) => setGuesses({ ...guesses, [`${scenario.id} ${position}`]: guess }),
    database: state.session?.databases.includes(database) === false ? "lab" : database,
    setDatabase,
  };
}

export type Workbench = ReturnType<typeof useWorkbench>;
