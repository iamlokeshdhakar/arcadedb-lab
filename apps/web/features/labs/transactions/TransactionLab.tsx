"use client";

import type { Client } from "@lab/lab-schema";
import { Answer } from "../frame/Answer";
import { Editor } from "../frame/Editor";
import frame from "../frame/Frame.module.css";
import { ScenarioHead, StepNote, StepText } from "../frame/Scenario";
import { SessionBar } from "../frame/SessionBar";
import { useWorkbench, type LabProps } from "../frame/useWorkbench";
import { Board } from "./Board";

export function TransactionLab(props: LabProps) {
  const bench = useWorkbench(props);
  const { answer, scenario } = bench;
  const clients = [
    ...new Set(scenario.steps.flatMap(({ client }): Client[] => (client ? [client] : []))),
  ].sort();
  return (
    <div className={frame.lab}>
      <SessionBar bench={bench} hybrid />
      <ScenarioHead bench={bench} lessons={props.lessons[scenario.id] ?? []} />
      <div className={frame.split}>
        <div className={frame.side}>
          <StepText bench={bench} />
          <Editor bench={bench} clients={clients} />
          {answer ? (
            <>
              <StepNote bench={bench} lessons={props.lessons[scenario.id] ?? []} />
              <Answer answer={answer} />
            </>
          ) : null}
        </div>
        <Board bench={bench} clients={clients} />
      </div>
    </div>
  );
}
