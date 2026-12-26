"use client";

import { Answer } from "../frame/Answer";
import frame from "../frame/Frame.module.css";
import { ScenarioHead, StepNote, StepText } from "../frame/Scenario";
import { SessionBar } from "../frame/SessionBar";
import { useWorkbench, type LabProps } from "../frame/useWorkbench";
import { Charts } from "./Charts";
import { MeasureForm } from "./MeasureForm";
import { resultsOf } from "./results";

export function PerformanceLab(props: LabProps) {
  const bench = useWorkbench(props);
  const { answer, scenario, recorded, step, runs, state } = bench;
  const results = resultsOf(runs);
  const { action } = step;
  return (
    <div className={frame.lab}>
      <SessionBar bench={bench} />
      <ScenarioHead bench={bench} lessons={props.lessons[scenario.id] ?? []} />
      <div className={frame.split}>
        <div className={frame.side}>
          <StepText bench={bench} />
          {action?.do === "measure" ? (
            <MeasureForm key={`${scenario.id} ${step.title}`} bench={bench} measure={action} />
          ) : null}
          {answer ? <StepNote bench={bench} lessons={props.lessons[scenario.id] ?? []} /> : null}
          {answer?.outcome.failure ? <Answer answer={answer} /> : null}
        </div>
        <div className={frame.picture}>
          {results.length > 0 ? (
            <Charts results={results} recorded={recorded} />
          ) : (
            <div className={frame.empty}>
              <p>
                {state.busy
                  ? "One moment…"
                  : "The numbers appear here as a chart. Press the button to measure."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
