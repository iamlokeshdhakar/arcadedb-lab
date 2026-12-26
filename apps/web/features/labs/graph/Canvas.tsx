"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Graph } from "@lab/lab-schema";
import { fit, layout } from "./layout";
import styles from "./Graph.module.css";

export const nameOf = (vertex: Graph["vertices"][number]) =>
  typeof vertex.properties.name === "string" ? vertex.properties.name : vertex.id;

interface CanvasProps {
  graph: Graph;
  /** The step in which each vertex was reached. */
  reached: ReadonlyMap<string, number>;
  selected: string | null;
  onSelect: (id: string) => void;
}

/** The picture. Everything in it is also in the list below it, for the keyboard and for screen readers. */
export function Canvas({ graph, reached, selected, onSelect }: CanvasProps) {
  const box = useRef<HTMLDivElement>(null);
  const arrow = useId();
  const [width, setWidth] = useState(720);
  const height = width < 560 ? 380 : 480;
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(
      ([entry]) => entry && setWidth(Math.max(280, entry.contentRect.width)),
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const shape = JSON.stringify([
    graph.vertices.map(({ id }) => id),
    graph.edges.map(({ from, to }) => [from, to]),
  ]);
  // The places depend on who is connected with whom, and not on names or numbers.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { unit } = useMemo(() => layout(graph, 1, 1), [shape]);
  const places = useMemo(() => fit(unit, width, height), [unit, width, height]);

  const degree = new Map<string, number>();
  for (const { from, to } of graph.edges) {
    for (const id of [from, to]) degree.set(id, (degree.get(id) ?? 0) + 1);
  }
  /** A name stands under its vertex, or above it when only the way down is taken by a line. */
  const above = (id: string) => {
    const place = places.get(id);
    if (!place || place.y < 48) return false;
    const steep = graph.edges.flatMap(({ from, to }) => {
      const other = places.get(from === id ? to : to === id ? from : "");
      if (!other || other === place) return [];
      const slope = (other.y - place.y) / (Math.hypot(other.x - place.x, other.y - place.y) || 1);
      return Math.abs(slope) > 0.6 ? [slope] : [];
    });
    return steep.some((slope) => slope > 0) && !steep.some((slope) => slope < 0);
  };
  const crowded = graph.vertices.length > 24;
  const busiest = Math.max(0, ...degree.values());
  const radius = (id: string) => (crowded && degree.get(id) !== busiest && id !== selected ? 8 : 17);

  return (
    <div ref={box} className={styles.canvas}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${graph.vertices.length} vertices and ${graph.edges.length} edges. The list below holds the same.`}
      >
        <defs>
          <marker
            id={arrow}
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="8"
            markerHeight="8"
            orient="auto"
          >
            <path d="M0 0.5L7 4L0 7.5" className={styles.arrow} />
          </marker>
        </defs>
        {graph.edges.map((edge) => {
          const [from, to] = [places.get(edge.from), places.get(edge.to)];
          if (!from || !to) return null;
          const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
          const [dx, dy] = [(to.x - from.x) / length, (to.y - from.y) / length];
          const [start, end] = [radius(edge.from), radius(edge.to) + 2];
          const walked = reached.has(edge.from) && reached.has(edge.to);
          return (
            <line
              key={edge.id}
              className={styles.edge}
              data-walked={walked || undefined}
              x1={from.x + dx * start}
              y1={from.y + dy * start}
              x2={to.x - dx * end}
              y2={to.y - dy * end}
              markerEnd={`url(#${arrow})`}
            />
          );
        })}
        {graph.vertices.map((vertex) => {
          const place = places.get(vertex.id);
          if (!place) return null;
          const step = reached.get(vertex.id);
          const size = radius(vertex.id);
          return (
            <g
              key={vertex.id}
              className={styles.vertex}
              data-reached={step === undefined ? undefined : step === 0 ? "start" : "yes"}
              data-selected={vertex.id === selected || undefined}
              onClick={() => onSelect(vertex.id)}
            >
              {vertex.id === selected ? (
                <circle cx={place.x} cy={place.y} r={size + 5} className={styles.ring} />
              ) : null}
              <circle cx={place.x} cy={place.y} r={size} />
              {step !== undefined && size > 10 ? (
                <text x={place.x} y={place.y + 5} className={styles.number}>
                  {step}
                </text>
              ) : null}
              {size > 10 ? (
                <text x={place.x} y={above(vertex.id) ? place.y - size - 9 : place.y + size + 16}>
                  {nameOf(vertex).slice(0, 14)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
