"use client";

import { Answer } from "../frame/Answer";
import { Editor } from "../frame/Editor";
import frame from "../frame/Frame.module.css";
import { ScenarioHead, StepNote, StepText } from "../frame/Scenario";
import { SessionBar } from "../frame/SessionBar";
import { useWorkbench, type LabProps } from "../frame/useWorkbench";
import { FileList } from "./FileList";
import { Recovery } from "./Recovery";
import { PageOf } from "./PageOf";
import { PowerFailure } from "./PowerFailure";
import { useStorage } from "./useStorage";

export function StorageLab(props: LabProps) {
  const bench = useWorkbench(props);
  const { answer, scenario, recorded } = bench;
  const storage = useStorage(bench);
  const { files, page, file } = storage;
  return (
    <div className={frame.lab}>
      <SessionBar bench={bench} hybrid />
      <ScenarioHead bench={bench} lessons={props.lessons[scenario.id] ?? []} />
      <div className={frame.split}>
        <div className={frame.side}>
          <StepText bench={bench} />
          <Editor bench={bench} />
          {answer ? (
            <>
              <StepNote bench={bench} lessons={props.lessons[scenario.id] ?? []} />
              <Answer answer={answer} />
            </>
          ) : null}
        </div>
        <div className={frame.picture}>
          {files ? (
            <>
              <FileList
                files={files}
                before={storage.before}
                open={file?.id ?? null}
                {...(!recorded && { onOpen: storage.open })}
              />
              {page && file ? (
                <PageOf view={page} file={file} onOpen={storage.open} fixed={recorded} />
              ) : null}
              <Recovery files={files} />
            </>
          ) : (
            <div className={frame.empty}>
              <p>
                {recorded
                  ? "Take the first step, and you see the files."
                  : "The files appear here once the database runs."}
              </p>
            </div>
          )}
        </div>
      </div>
      <PowerFailure />
    </div>
  );
}
