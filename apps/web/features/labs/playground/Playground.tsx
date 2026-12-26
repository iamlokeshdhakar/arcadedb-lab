"use client";

import { useState } from "react";
import { Answer } from "../frame/Answer";
import { Editor } from "../frame/Editor";
import frame from "../frame/Frame.module.css";
import { ScenarioHead, StepNote, StepText } from "../frame/Scenario";
import { SessionBar } from "../frame/SessionBar";
import { useWorkbench, type LabProps } from "../frame/useWorkbench";
import { Builder } from "./Builder";
import { RecordView } from "./RecordView";
import { Stored } from "./Stored";
import { useStructure } from "./useStructure";

export function Playground(props: LabProps) {
  const bench = useWorkbench(props);
  const { answer, state, recorded, database } = bench;
  const structure = useStructure(bench);
  const [record, setRecord] = useState<{ rid: string; database: string } | null>(null);
  const live = state.session !== undefined && !recorded;
  return (
    <div className={frame.lab}>
      <SessionBar bench={bench} />
      <ScenarioHead bench={bench} lessons={props.lessons[bench.scenario.id] ?? []} />
      <div className={frame.work}>
        <div className={frame.side}>
          <StepText bench={bench} />
          <Editor bench={bench} />
          {recorded ? null : <Builder bench={bench} types={structure?.types ?? []} />}
        </div>
        <div className={frame.side}>
          {answer ? (
            <>
              <Answer
                answer={answer}
                onRecord={
                  live && answer.database === database ? (rid) => setRecord({ rid, database }) : undefined
                }
              />
              <StepNote bench={bench} lessons={props.lessons[bench.scenario.id] ?? []} />
            </>
          ) : (
            <div className={frame.empty}>
              <p>
                {recorded
                  ? "The answer appears here. Press the button under the statement to see it."
                  : "The answer appears here. Run the step as it is first, then change the statement and run it again."}
              </p>
            </div>
          )}
          {live && record?.database === database ? (
            <RecordView key={record.rid} bench={bench} rid={record.rid} onClose={() => setRecord(null)} />
          ) : null}
        </div>
      </div>
      {live ? <Stored bench={bench} structure={structure} /> : null}
    </div>
  );
}
