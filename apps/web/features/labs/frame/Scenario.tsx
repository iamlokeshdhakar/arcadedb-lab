"use client";

import { useEffect, useId, useRef } from "react";
import { OutlineButton, TextLink } from "@/components/ui/Actions";
import { Icon } from "@/components/ui/Icon";
import { Meta, RichText } from "@/components/ui/Text";
import styles from "./Frame.module.css";
import type { LessonLink, Workbench } from "./useWorkbench";

/** What the steps need to know. A simulation has no database, so it brings its own. */
type Steps = Pick<
  Workbench,
  "scenario" | "scenarios" | "position" | "step" | "guess" | "setGuess" | "open" | "choose"
> & {
  answer: Pick<NonNullable<Workbench["answer"]>, "step"> | null;
};
type Scenarios = Pick<Workbench, "scenario" | "scenarios" | "position" | "done" | "choose" | "open"> & {
  state: Pick<Workbench["state"], "busy">;
};

/** The list of scenarios, the goal, and the steps as pills. */
export function ScenarioHead({ bench, lessons }: { bench: Scenarios; lessons: LessonLink[] }) {
  const { scenario, scenarios, state } = bench;
  const name = useId();
  const place = scenarios.indexOf(scenario) + 1;
  const groups = [...new Set(scenarios.map(({ group }) => group))];
  return (
    <div className={styles.scenario}>
      <h2 className="visually-hidden">{scenario.title}</h2>
      <div className={styles.choice}>
        <label htmlFor={name}>Scenario{scenarios.length > 1 ? ` ${place} of ${scenarios.length}` : ""}</label>
        <select
          id={name}
          value={scenario.id}
          disabled={state.busy !== null}
          onChange={(event) => bench.choose(event.target.value)}
        >
          {groups.map((group) => (
            <optgroup key={group} label={group}>
              {scenarios
                .filter((entry) => entry.group === group)
                .map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>
      <div className={styles.goal}>
        <p>{scenario.goal}</p>
        {lessons.length > 0 ? (
          <p className={styles.lessons}>
            <span>Read first:</span>
            {lessons.map(({ href, title }) => (
              <TextLink key={href} href={href}>
                {title}
              </TextLink>
            ))}
          </p>
        ) : null}
      </div>
      <ol className={styles.steps} aria-label="Steps">
        {scenario.steps.map((step, index) => {
          const done = bench.done.includes(index);
          return (
            <li key={step.title}>
              <button
                type="button"
                aria-current={index === bench.position ? "step" : undefined}
                onClick={() => bench.open(index)}
              >
                {done ? <Icon name="check" size={14} /> : `${index + 1}.`} {step.title}
                {done ? <span className="visually-hidden"> (done)</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The text of a step, and its question. */
export function StepText({ bench }: { bench: Steps }) {
  const { scenario, position, step, guess, setGuess } = bench;
  const name = useId();
  const top = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  // The button “Next” goes away with its step. So the new step takes the focus, and comes into view on a phone.
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    if (document.activeElement === document.body) top.current?.focus();
  }, [step]);
  return (
    <div ref={top} className={styles.step} tabIndex={-1}>
      <Meta>
        Step {position + 1} of {scenario.steps.length}
      </Meta>
      <h3>{step.title}</h3>
      <p>
        <RichText>{step.text}</RichText>
      </p>
      {step.predict ? (
        <fieldset className={styles.predict}>
          <legend>
            <span>Your guess first.</span> {step.predict.question}
          </legend>
          <div className={styles.options}>
            {step.predict.options.map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name={name}
                  checked={guess === option}
                  onChange={() => setGuess(option)}
                />
                {option}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}

/** What to take from a step, once it ran as it is written. */
export function StepNote({ bench, lessons = [] }: { bench: Steps; lessons?: LessonLink[] | undefined }) {
  const { answer, scenario, position, guess } = bench;
  const step = answer?.step === undefined || answer.step === null ? undefined : scenario.steps[answer.step];
  if (!step || !answer) return null;
  const right = step.predict?.answer;
  const mine = answer.step === position ? guess : undefined;
  const { note } = step;
  const next = scenario.steps[(answer.step ?? 0) + 1];
  const last = !next && answer.step === position;
  const following = last ? bench.scenarios[bench.scenarios.indexOf(scenario) + 1] : undefined;
  if (!right && !note && !next && !last) return null;
  return (
    <div className={styles.note} role="status">
      {right ? (
        <p>
          <strong>
            {mine === undefined
              ? "The answer"
              : mine === right
                ? "That’s what you said"
                : "Not what you said"}
            : {right}
            {/[.?!]$/.test(right) ? "" : "."}
          </strong>
        </p>
      ) : null}
      {note ? (
        <p>
          <RichText>{note}</RichText>
        </p>
      ) : null}
      {next && answer.step === position ? (
        <button type="button" className={styles.next} onClick={() => bench.open(position + 1)}>
          Next: {next.title} <Icon name="arrow-right" size={14} />
        </button>
      ) : null}
      {last ? (
        <div className={styles.end}>
          <p>
            <strong>
              {following ? "That was the last step." : "That was the last step of the last scenario."}
            </strong>
            {lessons.length > 0 ? " These lessons say why it works this way:" : ""}
          </p>
          {lessons.length > 0 ? (
            <p className={styles.lessons}>
              {lessons.map(({ href, title }) => (
                <TextLink key={href} href={href}>
                  {title}
                </TextLink>
              ))}
            </p>
          ) : null}
          {following ? (
            <OutlineButton onClick={() => bench.choose(following.id)}>
              Next scenario: {following.title}
            </OutlineButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
