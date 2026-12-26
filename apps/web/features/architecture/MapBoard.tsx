"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { neighbor, planMap } from "./geometry";
import styles from "./Map.module.css";
import { Sign, toneOf } from "./Sign";
import type { MapState } from "./state";
import type { ArchitectureData } from "./types";

interface MapBoardProps {
  data: ArchitectureData;
  state: MapState;
  zoom: number;
  /** Without it, the parts are links to the text version. That is what a page without scripts shows. */
  onPart: ((id: string) => void) | null;
}

/** Below this width, the parts stand in a list and the lines are left out. Map.module.css has it too. */
const smallestMap = 760;

/** The place on the map, as variables: the list of a narrow window doesn't use them. */
const place = (sizes: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(sizes).map(([name, size]) => [`--${name}`, `${size}px`]),
  ) as CSSProperties;

const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];

export function MapBoard({ data, state, zoom, onPart }: MapBoardProps) {
  const { view, part, flow, step } = state;
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [stop, setStop] = useState<string | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.min(1160, Math.max(smallestMap, Math.floor(entry.contentRect.width))));
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const plan = useMemo(() => planMap(view, width), [view, width]);
  const parts = useMemo(() => new Map(data.parts.map((entry) => [entry.id, entry])), [data]);

  const now = flow?.steps[step];
  const near = new Set(part?.works.map((entry) => entry.part));
  const quiet = Boolean(part ?? now);
  const isLit = (id: string) => (now ? now.parts.includes(id) : id === part?.id || near.has(id));
  const isLineLit = (name: string) =>
    now ? now.lines.includes(name) : name.split(" > ").includes(part?.id ?? "");

  // One stop for the Tab key. The arrow keys lead on from there.
  const shown = plan.nodes.some((node) => node.id === stop) ? stop : null;
  const tabStop = shown ?? (plan.nodes.some((node) => node.id === part?.id) ? part?.id : plan.nodes[0]?.id);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!keys.includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    const from = (event.target as HTMLElement).dataset.part;
    const to = from ? neighbor(plan.nodes, from, event.key) : null;
    if (!from) return;
    event.preventDefault();
    if (to) event.currentTarget.querySelector<HTMLElement>(`[data-part="${to}"]`)?.focus();
  };

  return (
    <div ref={box} className={styles.window} data-zoomed={zoom > 1 ? "" : undefined}>
      <div
        className={styles.sheet}
        style={
          {
            "--map-width": `${plan.width}px`,
            "--map-height": `${plan.height}px`,
            "--map-zoom": zoom,
          } as CSSProperties
        }
      >
        <div
          className={styles.map}
          role="group"
          aria-label={onPart ? `${view.name}: map of the parts. Arrow keys move between them.` : view.name}
          data-quiet={quiet ? "" : undefined}
          onKeyDown={onPart ? onKeyDown : undefined}
        >
          {plan.bands.map((band) => (
            <div
              key={band.label}
              className={styles.band}
              style={place({ top: band.y, height: band.height, label: band.labelWidth - 20 })}
            >
              <p className={styles.bandLabel}>{band.label}</p>
              <div className={styles.parts}>
                {plan.nodes
                  .filter((node) => node.y > band.y && node.y < band.y + band.height)
                  .map((node) => {
                    const entry = parts.get(node.id);
                    if (!entry) return null;
                    const lit = quiet && isLit(node.id);
                    const open = node.id === part?.id;
                    const shared = {
                      className: styles.part,
                      "data-part": node.id,
                      "data-tone": quiet && !lit ? undefined : toneOf(entry.group),
                      "data-state": open ? "open" : lit ? "lit" : quiet ? "quiet" : undefined,
                      style: place({
                        left: node.x,
                        top: node.y - band.y,
                        width: node.width,
                        height: node.height,
                      }),
                    };
                    const content = (
                      <>
                        <Sign group={entry.group} size={14} />
                        <span>{entry.label}</span>
                      </>
                    );
                    if (!onPart)
                      return (
                        <a key={node.id} {...shared} href={`#part-${node.id}`}>
                          {content}
                        </a>
                      );
                    return (
                      <button
                        key={node.id}
                        type="button"
                        {...shared}
                        aria-pressed={open}
                        tabIndex={node.id === tabStop ? 0 : -1}
                        onFocus={() => setStop(node.id)}
                        onClick={() => onPart(node.id)}
                      >
                        {content}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
          <svg
            className={styles.lines}
            width={plan.width}
            height={plan.height}
            viewBox={`0 0 ${plan.width} ${plan.height}`}
            aria-hidden="true"
            focusable="false"
          >
            {/* Lit lines come last, so that nothing crosses them. */}
            {[...plan.lines]
              .sort((a, b) => Number(isLineLit(a.name)) - Number(isLineLit(b.name)))
              .map((line) => (
                <g
                  key={line.name}
                  data-state={quiet ? (isLineLit(line.name) ? (now ? "moving" : "lit") : "quiet") : undefined}
                >
                  <path d={line.path} />
                  <path
                    className={styles.tip}
                    d="M-4.5 -8L4.5 -8L0 0z"
                    transform={`translate(${line.tip.x} ${line.tip.y}) rotate(${line.tip.turn})`}
                  />
                </g>
              ))}
          </svg>
        </div>
      </div>
    </div>
  );
}
