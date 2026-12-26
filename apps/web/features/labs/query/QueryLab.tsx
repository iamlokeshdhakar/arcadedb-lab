"use client";

import { useState, type ReactNode } from "react";
import { OutlineButton } from "@/components/ui/Actions";
import { Answer } from "../frame/Answer";
import { Editor } from "../frame/Editor";
import frame from "../frame/Frame.module.css";
import { ScenarioHead, StepNote, StepText } from "../frame/Scenario";
import { SessionBar } from "../frame/SessionBar";
import { useWorkbench, type Answer as AnswerData, type LabProps } from "../frame/useWorkbench";
import styles from "./Query.module.css";

const names = { sql: "SQL", sqlscript: "SQL script", opencypher: "openCypher" };

export function QueryLab(props: LabProps) {
  const bench = useWorkbench(props);
  const { answer } = bench;
  /** Stays when the scenario changes. */
  const [kept, setKept] = useState<AnswerData | null>(null);
  return (
    <div className={frame.lab}>
      <SessionBar bench={bench} />
      <ScenarioHead bench={bench} lessons={props.lessons[bench.scenario.id] ?? []} />
      <div className={frame.work}>
        <div className={frame.side}>
          <StepText bench={bench} />
          <Editor bench={bench} full />
        </div>
        <div className={frame.side}>
          {answer ? (
            <>
              <Answer answer={answer} />
              <StepNote bench={bench} lessons={props.lessons[bench.scenario.id] ?? []} />
              {answer !== kept ? (
                <OutlineButton onClick={() => setKept(answer)}>Keep for comparison</OutlineButton>
              ) : (
                <p>Kept below. Run something else and compare.</p>
              )}
            </>
          ) : (
            <div className={frame.empty}>
              <p>The answer and its plan appear here. Press the button under the statement.</p>
            </div>
          )}
        </div>
      </div>
      {kept ? (
        <section className={styles.compare} aria-label="Comparison">
          <Side answer={kept} title="Kept">
            <button type="button" className={frame.plain} onClick={() => setKept(null)}>
              Remove
            </button>
          </Side>
          {answer && answer !== kept ? <Side answer={answer} title="Now" /> : null}
        </section>
      ) : null}
    </div>
  );
}

interface SideProps {
  answer: AnswerData;
  title: string;
  children?: ReactNode;
}

function Side({ answer, title, children }: SideProps) {
  return (
    <div className={frame.side}>
      <pre className={styles.statement} tabIndex={0} role="group" aria-label={`${title}: statement`}>
        <span>
          {names[answer.draft.language]}
          {answer.draft.mode === "run" ? "" : `, ${answer.draft.mode.toUpperCase()}`}
        </span>
        {`\n${answer.draft.statement}`}
      </pre>
      <Answer answer={answer} title={title} />
      {children}
    </div>
  );
}
