import { stagesOf, type Outcome, type Stage } from "@lab/lab-schema";
import styles from "./Plan.module.css";
import frame from "./Frame.module.css";

const number = (value: number) => value.toLocaleString("en-US");

const time = (micros: number) =>
  micros < 1000
    ? `${micros} µs`
    : `${(micros / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })} ms`;

const times = (stages: Stage[]): number[] =>
  stages.flatMap(({ micros, sides }) => [micros ?? 0, ...sides.flatMap(times)]);

/** How a query runs: its steps from the first to the last, in plain words and in the words of the plan. */
export function Plan({ plan, timed }: { plan: NonNullable<Outcome["plan"]>; timed: boolean }) {
  const stages = stagesOf(plan);
  const longest = Math.max(1, ...times(stages));
  const guessed = stages.some(({ guess }) => guess !== null);
  return (
    <div className={frame.plan}>
      <h4>{timed ? "What it did, from top to bottom" : "What it would do, from top to bottom"}</h4>
      {stages.length > 0 ? (
        <>
          <Flow stages={stages} longest={longest} />
          {guessed ? <p>Expected rows are a guess that the planner made before it ran anything.</p> : null}
          <details className={styles.whole}>
            <summary>The plan as ArcadeDB writes it</summary>
            <PlanText text={plan.text} />
          </details>
        </>
      ) : (
        <PlanText text={plan.text} />
      )}
    </div>
  );
}

function PlanText({ text }: { text: string }) {
  return (
    <pre className={frame.raw} tabIndex={0} role="group" aria-label="Plan">
      {text}
    </pre>
  );
}

function Flow({ stages, longest }: { stages: Stage[]; longest: number }) {
  return (
    <ol className={styles.flow}>
      {stages.map((stage, index) => (
        <li key={index}>
          {stage.sides.length > 0 ? (
            <div className={styles.sides}>
              {stage.sides.map((side, at) => (
                <Flow key={at} stages={side} longest={longest} />
              ))}
            </div>
          ) : null}
          <div className={styles.stage}>
            <p>
              <span>{stage.does ?? stage.name}</span>
              <Numbers stage={stage} />
            </p>
            {stage.micros !== null ? (
              <span className={styles.time} aria-hidden="true">
                <span style={{ inlineSize: `${Math.max(1, (stage.micros / longest) * 100)}%` }} />
              </span>
            ) : null}
            <code>{[stage.does ? stage.name : "", ...stage.detail].filter(Boolean).join(" · ")}</code>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Numbers({ stage: { micros, rows, guess } }: { stage: Stage }) {
  const parts = [
    ...(rows === null ? [] : [`${number(rows)} ${rows === 1 ? "row" : "rows"}`]),
    ...(guess === null ? [] : [`expects ${number(guess)} ${guess === 1 ? "row" : "rows"}`]),
    ...(micros === null ? [] : [time(micros)]),
  ];
  return parts.length > 0 ? <strong>{parts.join(", ")}</strong> : null;
}
