"use client";

import { useState } from "react";
import {
  happen,
  newCluster,
  type Cluster,
  type ClusterEvent,
  type Compared,
  type Quorum,
  type Reply,
  type Scenario,
  type ScenarioStep,
} from "@lab/lab-schema";

export interface Moment {
  event: ClusterEvent;
  /** The step, when the learner took it as it is written. */
  step: number | null;
}

/** Everything follows from what has happened, so there is nothing else to remember. */
export function tell(quorum: Quorum, moments: Moment[]): { cluster: Cluster; reply: Reply | null } {
  let now: { cluster: Cluster; reply: Reply | null } = { cluster: newCluster(quorum), reply: null };
  for (const { event } of moments) now = happen(now.cluster, event);
  return now;
}

/** The steps up to this one, as they are written. */
export const upTo = (scenario: Scenario, last: number): Moment[] =>
  scenario.steps.slice(0, last + 1).flatMap(({ cluster: event }, step) => (event ? [{ event, step }] : []));

export function useCluster(scenarios: Scenario[], compared: Compared[], first?: string) {
  const [chosen, setChosen] = useState(first ?? scenarios[0]?.id ?? "");
  const scenario = (scenarios.find(({ id }) => id === chosen) ?? scenarios[0]) as Scenario;
  const [position, setPosition] = useState(0);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [guesses, setGuesses] = useState<Record<string, string>>({});
  const step = (scenario.steps[position] ?? scenario.steps[0]) as ScenarioStep;
  const { cluster, reply } = tell(scenario.quorum ?? "majority", moments);
  const last = moments.at(-1);
  const place = `${scenario.id} ${position}`;
  // Only a story that went as it is written can be held against the real servers.
  const written = moments.every((moment, at) => moment.step === at);
  const real = written && last ? compared.find((each) => each.scenario === scenario.id) : undefined;

  return {
    ...{ scenario, scenarios, position, step, cluster, reply, moments },
    event: last?.event,
    answer: last?.step === undefined || last.step === null ? null : { step: last.step },
    real: real?.answers[moments.length - 1] ?? null,
    done: written ? moments.map((_, at) => at) : [],
    state: { busy: null },
    guess: guesses[place],
    setGuess: (guess: string) => setGuesses({ ...guesses, [place]: guess }),
    open: setPosition,
    /** Takes the open step. The steps before it are taken as they are written, whatever happened meanwhile. */
    take: () => setMoments(upTo(scenario, position)),
    /** Something of the learner's own. */
    act: (event: ClusterEvent) => setMoments([...moments, { event, step: null }]),
    choose: (id: string) => {
      setChosen(id);
      setPosition(0);
      setMoments([]);
    },
    reset: () => {
      setPosition(0);
      setMoments([]);
    },
  };
}
