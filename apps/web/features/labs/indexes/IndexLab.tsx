"use client";

import { PrimaryButton } from "@/components/ui/Actions";
import { Answer } from "../frame/Answer";
import { Editor } from "../frame/Editor";
import frame from "../frame/Frame.module.css";
import { ScenarioHead, StepNote, StepText } from "../frame/Scenario";
import { SessionBar } from "../frame/SessionBar";
import { useWorkbench, type LabProps } from "../frame/useWorkbench";
import { Picture } from "./Picture";
import { SearchForm } from "./SearchForm";
import { useIndex } from "./useIndex";

export function IndexLab(props: LabProps) {
  const bench = useWorkbench(props);
  const { answer, scenario, recorded, state } = bench;
  const { indexes, search, view, open } = useIndex(bench);
  const live = state.session !== undefined && !recorded;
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
          {live && indexes.length > 0 ? (
            <SearchForm
              key={`${search.index} ${search.key}`}
              indexes={indexes}
              search={search}
              onSearch={open}
            />
          ) : null}
          {view ? (
            <Picture view={view} asked={recorded ? "" : search.key} />
          ) : (
            <div className={frame.empty}>
              <p>
                {recorded
                  ? "Take the first step, and you see the index."
                  : state.busy
                    ? "One moment…"
                    : live
                      ? "There is no index yet, or the lab is still reading it."
                      : "The index appears here once the database runs."}
              </p>
              {state.available && !state.session && !recorded ? (
                <PrimaryButton disabled={state.busy !== null} onClick={() => void bench.reset()}>
                  {state.other ? "Load the data" : "Start ArcadeDB"}
                </PrimaryButton>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
