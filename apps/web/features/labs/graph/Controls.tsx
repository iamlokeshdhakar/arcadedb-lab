"use client";

import { useId, useState } from "react";
import { sqlName, sqlText, walkStatement, type Graph, type Walk } from "@lab/lab-schema";
import { OutlineButton } from "@/components/ui/Actions";
import frame from "../frame/Frame.module.css";
import type { Workbench } from "../frame/useWorkbench";
import { nameOf } from "./Canvas";
import styles from "./Graph.module.css";

interface ControlsProps {
  bench: Workbench;
  graph: Graph;
  selected: Graph["vertices"][number] | undefined;
}

const directions: { id: Walk["direction"]; name: string }[] = [
  { id: "out", name: "Along" },
  { id: "in", name: "Against" },
  { id: "both", name: "Both" },
];

/** Walks and changes. Each one writes its statement into the editor and runs it. */
export function Controls({ bench, graph, selected }: ControlsProps) {
  const edgeTypes = [...new Set(graph.edges.map(({ type }) => type))];
  const vertexTypes = [...new Set(graph.vertices.map(({ type }) => type))];
  const depthId = useId();
  const [direction, setDirection] = useState<Walk["direction"]>("out");
  const [edge, setEdge] = useState("");
  const [depth, setDepth] = useState(2);
  const [name, setName] = useState("");
  const [to, setTo] = useState("");
  const busy = bench.state.busy !== null;
  const run = (statement: string) => {
    const draft = {
      language: "sql",
      mode: "run",
      statement,
      ...{ parameters: "", client: null, action: null },
    } as const;
    bench.setDraft(draft);
    void bench.run(draft);
  };
  const others = graph.vertices.filter(({ id }) => id !== selected?.id);
  const target = others.some(({ id }) => id === to) ? to : (others[0]?.id ?? "");
  const type = selected?.type ?? vertexTypes[0] ?? "";
  // The scenarios with a graph start with an edge type, even when there is no edge yet.
  const edgeType =
    edgeTypes[0] ??
    bench.scenario.seed.map(({ statement }) => /CREATE EDGE TYPE (\w+)/.exec(statement)?.[1]).find(Boolean);
  return (
    <div className={styles.controls}>
      <form
        className={frame.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (selected) run(walkStatement({ direction, edge: edge || null, depth }, selected.id));
        }}
      >
        <h3>Walk from {selected ? nameOf(selected) : "a vertex"}</h3>
        <div className={styles.toggle} role="group" aria-label="Follow the arrows">
          {directions.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={direction === entry.id}
              onClick={() => setDirection(entry.id)}
            >
              {entry.name}
            </button>
          ))}
        </div>
        {edgeTypes.length > 1 ? (
          <label>
            Edges
            <select value={edge} onChange={(event) => setEdge(event.target.value)}>
              <option value="">All types</option>
              {edgeTypes.map((entry) => (
                <option key={entry}>{entry}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label htmlFor={depthId}>
          Steps: {depth}
          <input
            id={depthId}
            type="range"
            min={1}
            max={6}
            value={depth}
            onChange={(event) => setDepth(Number(event.target.value))}
          />
        </label>
        <OutlineButton type="submit" disabled={busy || !selected}>
          Walk
        </OutlineButton>
      </form>
      <form
        className={frame.form}
        onSubmit={(event) => {
          event.preventDefault();
          run(`INSERT INTO ${sqlName(type)} SET name = ${sqlText(name.trim())}`);
          setName("");
        }}
      >
        <h3>Add a vertex</h3>
        <label>
          Name
          <input value={name} maxLength={40} onChange={(event) => setName(event.target.value)} />
        </label>
        <OutlineButton type="submit" disabled={busy || type === "" || name.trim() === ""}>
          Add
        </OutlineButton>
      </form>
      <form
        className={frame.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (selected && edgeType) run(`CREATE EDGE ${sqlName(edgeType)} FROM ${selected.id} TO ${target}`);
        }}
      >
        <h3>Connect {selected ? nameOf(selected) : "a vertex"} to</h3>
        <label>
          Vertex
          <select value={target} onChange={(event) => setTo(event.target.value)}>
            {others.map((vertex) => (
              <option key={vertex.id} value={vertex.id}>
                {nameOf(vertex)}
              </option>
            ))}
          </select>
        </label>
        <OutlineButton type="submit" disabled={busy || !selected || !edgeType || target === ""}>
          Connect
        </OutlineButton>
      </form>
    </div>
  );
}
