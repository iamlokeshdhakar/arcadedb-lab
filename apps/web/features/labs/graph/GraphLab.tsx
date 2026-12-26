"use client";

import { useState } from "react";
import type { Graph } from "@lab/lab-schema";
import { PrimaryButton } from "@/components/ui/Actions";
import { Answer } from "../frame/Answer";
import { Editor } from "../frame/Editor";
import frame from "../frame/Frame.module.css";
import { ScenarioHead, StepNote, StepText } from "../frame/Scenario";
import { SessionBar } from "../frame/SessionBar";
import { useWorkbench, type LabProps, type Workbench } from "../frame/useWorkbench";
import { Canvas, nameOf } from "./Canvas";
import { Controls } from "./Controls";
import { useGraph } from "./useGraph";
import styles from "./Graph.module.css";

/** A walk answers with a record id and the number of steps to it. */
function reachedBy(answer: Workbench["answer"]): Map<string, number> {
  const rows = answer?.outcome.rows ?? [];
  return new Map(
    rows.flatMap((row) =>
      typeof row["@rid"] === "string" && typeof row.depth === "number"
        ? [[row["@rid"], row.depth] as const]
        : [],
    ),
  );
}

export function GraphLab(props: LabProps) {
  const bench = useWorkbench(props);
  const { answer, state, recorded, scenario } = bench;
  // A recording keeps only the finished graph, so it waits for the last step that changes something.
  const finished = scenario.steps.findLastIndex((step) => !step.walk);
  const early = recorded && finished >= 0 && !bench.done.includes(finished);
  const found = useGraph(bench);
  const graph = early ? null : found;
  const reached = reachedBy(answer);
  const [chosen, setChosen] = useState<string | null>(null);
  const start = [...reached].find(([, step]) => step === 0)?.[0];
  const ids = new Set(graph?.vertices.map(({ id }) => id));
  const selected = [chosen, start, graph?.vertices[0]?.id].find((id) => id && ids.has(id)) ?? null;
  const vertex = graph?.vertices.find(({ id }) => id === selected);
  const live = state.session !== undefined && !recorded;
  return (
    <div className={frame.lab}>
      <SessionBar bench={bench} />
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
        <div className={styles.picture}>
          {graph && graph.vertices.length > 0 ? (
            <>
              <Canvas graph={graph} reached={reached} selected={selected} onSelect={setChosen} />
              <Caption graph={graph} reached={reached.size} ending={recorded && finished >= 0} />
              <List graph={graph} reached={reached} selected={selected} onSelect={setChosen} />
            </>
          ) : (
            <div className={styles.blank}>
              <p>
                {state.busy
                  ? "One moment…"
                  : recorded
                    ? "The graph appears here once it is built."
                    : "The graph appears here once the database runs."}
              </p>
              {state.available && !state.session ? (
                <PrimaryButton disabled={state.busy !== null} onClick={() => void bench.reset()}>
                  {state.other ? "Load the graph" : "Start ArcadeDB"}
                </PrimaryButton>
              ) : null}
            </div>
          )}
        </div>
      </div>
      {live && graph ? <Controls bench={bench} graph={graph} selected={vertex} /> : null}
    </div>
  );
}

/** `ending` says that the picture shows how the scenario ends, and not the open step. */
function Caption({ graph, reached, ending }: { graph: Graph; reached: number; ending: boolean }) {
  const { vertices, edges, total } = graph;
  const sample = vertices.length < total.vertices || edges.length < total.edges;
  const number = (value: number) => value.toLocaleString("en-US");
  const several = (value: number, one: string, many: string) =>
    `${number(value)} ${value === 1 ? one : many}`;
  return (
    <p className={styles.caption}>
      {sample
        ? `A sample: ${number(vertices.length)} of ${number(total.vertices)} vertices, ${number(edges.length)} of ${number(total.edges)} edges.`
        : `${several(total.vertices, "vertex", "vertices")} and ${several(total.edges, "edge", "edges")}.`}{" "}
      {reached > 0
        ? "Numbers say after how many steps a vertex was reached."
        : "Select a vertex to look at it."}
      {ending ? " This is the graph after the last step." : ""}
    </p>
  );
}

interface ListProps {
  graph: Graph;
  reached: ReadonlyMap<string, number>;
  selected: string | null;
  onSelect: (id: string) => void;
}

/** The same graph without a picture. */
function List({ graph, reached, selected, onSelect }: ListProps) {
  const names = new Map(graph.vertices.map((vertex) => [vertex.id, nameOf(vertex)]));
  return (
    <details className={styles.list}>
      <summary>The same as a list</summary>
      <div className={frame.table} tabIndex={0} role="group" aria-label="Vertices">
        <table>
          <thead>
            <tr>
              <th scope="col">Vertex</th>
              <th scope="col">Id</th>
              <th scope="col">Leads to</th>
              <th scope="col">Reached in step</th>
            </tr>
          </thead>
          <tbody>
            {graph.vertices.map((vertex) => (
              <tr key={vertex.id}>
                <td>
                  <button
                    type="button"
                    aria-pressed={vertex.id === selected}
                    onClick={() => onSelect(vertex.id)}
                  >
                    {nameOf(vertex)}
                  </button>
                </td>
                <td>{vertex.id}</td>
                <td>
                  {graph.edges
                    .filter(({ from }) => from === vertex.id)
                    .map(({ to }) => names.get(to))
                    .join(", ") || "nobody"}
                </td>
                <td>{reached.get(vertex.id) ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
