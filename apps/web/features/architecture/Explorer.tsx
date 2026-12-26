"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { Icon } from "@/components/ui/Icon";
import { Label } from "@/components/ui/Text";
import styles from "./Explorer.module.css";
import { FlowPanel } from "./FlowPanel";
import { MapBoard } from "./MapBoard";
import { PartPanel } from "./PartPanel";
import { partsOf, queryOf, readState, type MapState, type Target } from "./state";
import type { ArchitectureData } from "./types";
import { ViewPanel } from "./ViewPanel";

/** The map with its views, steps and panel. The server sends the first view, so the page is never empty. */
export function Explorer({ data }: { data: ArchitectureData }) {
  return (
    <Suspense fallback={<Frame data={data} state={readState(data, new URLSearchParams())} go={null} />}>
      <LiveExplorer data={data} />
    </Suspense>
  );
}

function LiveExplorer({ data }: { data: ArchitectureData }) {
  const query = useSearchParams();
  const pathname = usePathname();
  const state = useMemo(() => readState(data, new URLSearchParams(query)), [data, query]);
  const go = useCallback<Go>(
    (target, how = "push") => {
      const address = pathname + queryOf(data, target);
      if (how === "push") window.history.pushState(null, "", address);
      else window.history.replaceState(null, "", address);
    },
    [data, pathname],
  );
  return <Frame data={data} state={state} go={go} />;
}

type Go = (target: Target, how?: "push" | "replace") => void;

interface FrameProps {
  data: ArchitectureData;
  state: MapState;
  /** Null on the server, where nothing can be pressed yet. */
  go: Go | null;
}

const zooms = [1, 1.25, 1.5, 1.75];
const nothing = () => undefined;
const never = () => () => undefined;

function Frame({ data, state, go }: FrameProps) {
  const { view, part, flow, step } = state;
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [zoom, setZoom] = useState(0);
  const canGrow = useSyncExternalStore(
    never,
    () => document.fullscreenEnabled,
    () => false,
  );

  // Whoever opens a part or a flow is led to its heading, also from a link or the search.
  const opened = part ? `part ${part.id}` : flow ? `flow ${flow.id}` : null;
  const follows = flow !== null;
  useEffect(() => {
    if (!opened) return;
    heading.current?.focus();
    // The questions stand above the map. Without this, the text of the first step stays under the window.
    const end = panel.current?.getBoundingClientRect().bottom ?? 0;
    if (follows && end > window.innerHeight + 1) stage.current?.scrollIntoView();
  }, [opened, follows]);

  const press = go ?? nothing;
  const close = () => {
    const from = part?.id;
    press({ view: view.id });
    // The focus goes back to the map, where the reader came from.
    const next = frame.current?.querySelector<HTMLElement>(
      from ? `[data-part="${from}"]` : '[data-part][tabindex="0"]',
    );
    next?.focus({ preventScroll: true });
  };
  const toView = (id: string) => {
    const next = data.views.find((candidate) => candidate.id === id);
    const stays = part && next && partsOf(next).includes(part.id) ? part.id : null;
    press({ view: id, part: stays });
  };
  const toPart = (id: string) => {
    if (id === part?.id) close();
    else press({ view: view.id, part: id });
  };
  const toStep = useCallback(
    (next: number) => {
      if (flow) go?.({ flow: flow.id, step: next }, "replace");
    },
    [flow, go],
  );
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !opened) return;
    event.preventDefault();
    close();
  };
  const inView = new Set(partsOf(view));

  return (
    <div ref={frame} className={styles.explorer} data-live={go ? "" : undefined} onKeyDown={onKeyDown}>
      <div className={styles.views}>
        <div className={styles.scroll} role="group" aria-label="Views of the map" data-needs-script>
          {data.views.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={styles.view}
              aria-pressed={entry === view}
              onClick={() => toView(entry.id)}
            >
              {entry.name}
            </button>
          ))}
        </div>
        <div className={styles.scale}>
          <span className="visually-hidden">{data.scale.title}:</span>
          <ol>
            {data.scale.steps.map((entry) => (
              <li key={entry.part} data-here={inView.has(entry.part) ? "" : undefined}>
                {entry.name}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className={styles.flows} data-tone="mist" data-needs-script>
        <Label as="h3">Follow it step by step</Label>
        <div className={styles.scroll} role="group" aria-label="Questions to follow on the map">
          {data.flows.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={styles.flow}
              aria-pressed={entry === flow}
              onClick={() => (entry === flow ? close() : press({ flow: entry.id }))}
            >
              {entry.question}
            </button>
          ))}
        </div>
      </div>

      <div ref={stage} className={styles.stage}>
        <div className={styles.mapCard}>
          <MapBoard data={data} state={state} zoom={zooms[zoom] ?? 1} onPart={go ? toPart : null} />
          <div className={styles.tools} data-needs-script>
            <p>Press a part, or move with the arrow keys.</p>
            <div role="group" aria-label="Size of the map">
              <button
                type="button"
                aria-label="Smaller"
                disabled={zoom === 0}
                onClick={() => setZoom(zoom - 1)}
              >
                <Icon name="minus" size={16} />
              </button>
              <button type="button" disabled={zoom === 0} onClick={() => setZoom(0)}>
                Fit
              </button>
              <button
                type="button"
                aria-label="Larger"
                disabled={zoom === zooms.length - 1}
                onClick={() => setZoom(zoom + 1)}
              >
                <Icon name="plus" size={16} />
              </button>
              {canGrow ? (
                <button
                  type="button"
                  onClick={() => {
                    if (document.fullscreenElement) void document.exitFullscreen();
                    else void frame.current?.requestFullscreen();
                  }}
                >
                  Full screen
                </button>
              ) : null}
            </div>
          </div>
        </div>
        <section
          ref={panel}
          className={styles.panel}
          data-open={opened ? "" : undefined}
          aria-label={part ? "The part you chose" : flow ? "The steps" : "About this view"}
          // A new part starts at its beginning, and not where the last one was scrolled to.
          key={opened ?? view.id}
          tabIndex={0}
        >
          {part ? (
            <PartPanel
              data={data}
              part={part}
              view={view}
              heading={heading}
              onPart={(id) => press({ view: view.id, part: id })}
              onView={toView}
              onClose={close}
            />
          ) : flow ? (
            <FlowPanel
              flow={flow}
              sources={data.sources}
              step={step}
              heading={heading}
              onStep={toStep}
              onClose={close}
            />
          ) : (
            <ViewPanel data={data} view={view} onFlow={go ? (id) => press({ flow: id }) : null} />
          )}
        </section>
      </div>
    </div>
  );
}
