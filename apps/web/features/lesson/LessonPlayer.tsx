"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CircleArrow, PrimaryButton } from "@/components/ui/Actions";
import { Icon } from "@/components/ui/Icon";
import { Meta } from "@/components/ui/Text";
import { saveVisit, type LessonAddress } from "@/features/progress/LessonTracker";
import { setSetting, useSetting } from "@/features/reader/useSetting";
import { setPlayer, type Step } from "./player";
import styles from "./Player.module.css";
import { currentPart } from "./reading-position";

/** The step that holds an element, so that any link into a lesson opens the right one. */
function stepOf(id: string): string | undefined {
  return document.getElementById(id)?.closest<HTMLElement>("[data-step]")?.dataset.step;
}

/**
 * Shows a written lesson one step at a time, or as one page. The page itself always holds
 * the whole lesson. Without scripts, or for a search engine, everything is visible.
 */
export function LessonPlayer({ steps, lesson }: { steps: Step[]; lesson: LessonAddress }) {
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  const reading = useSetting("reading");
  const first = steps[0]?.id ?? "";
  const [current, setCurrent] = useState(first);
  /** The step the reader asked for, until the page has moved there. Scrolling asks for nothing. */
  const wanted = useRef<string | null>(null);
  /** A part inside that step, such as an example, when the address names one. */
  const inside = useRef<string | null>(null);
  const at = Math.max(
    steps.findIndex((step) => step.id === current),
    0,
  );
  const step = steps[at];
  const next = steps[at + 1];
  const previous = steps[at - 1];

  const open = useCallback((id: string) => {
    wanted.current = id;
    setCurrent(id);
  }, []);

  // A link with a part in its address opens that part.
  useEffect(() => {
    const follow = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const found = id ? stepOf(id) : undefined;
      if (!found) return;
      inside.current = found === id ? null : id;
      open(found);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [open]);

  useEffect(() => {
    setPlayer({ steps, current });
    return () => setPlayer(null);
  }, [steps, current]);

  // After a step has changed, the reader starts at its top and its heading has the focus.
  useEffect(() => {
    if (wanted.current !== current) return;
    wanted.current = null;
    const heading = document.getElementById(current);
    if (reading === "steps") {
      window.scrollTo(0, 0);
      if (inside.current) document.getElementById(inside.current)?.scrollIntoView();
      inside.current = null;
      heading?.focus({ preventScroll: true });
      const url = new URL(window.location.href);
      url.hash = current === first ? "" : current;
      window.history.replaceState(null, "", url);
    } else {
      heading?.scrollIntoView();
      heading?.focus({ preventScroll: true });
    }
  }, [current, reading, first]);

  // On one page, the step is the part that the reader has reached.
  useEffect(() => {
    if (reading !== "page") return;
    const update = () => setCurrent(currentPart(steps)?.id ?? first);
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [reading, steps, first]);

  useEffect(() => {
    if (!step || step.id === first) return;
    const timer = setTimeout(() => saveVisit(lesson, { id: step.id, title: step.title }), 200);
    return () => clearTimeout(timer);
  }, [step, first, lesson]);

  if (!step) return null;
  return (
    <>
      <style>{`html[data-reading="steps"] [data-step]:not([data-step=${JSON.stringify(current)}]){display:none}`}</style>
      {/* A later step hides the title with the first one. The page keeps a name for screen readers. */}
      {reading === "steps" && at > 0 ? <h1 className="visually-hidden">{steps[0]?.title}</h1> : null}
      <div className={styles.dock}>
        <div ref={list} id={listId} popover="auto" className={styles.list}>
          <nav aria-label="Steps of this lesson">
            <ol>
              {steps.map((entry, index) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-current={entry.id === current ? "step" : undefined}
                    onClick={() => {
                      list.current?.hidePopover();
                      open(entry.id);
                    }}
                  >
                    <span>{index + 1}</span>
                    {entry.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
        <div className={styles.controls} role="group" aria-label="Lesson controls">
          <button
            type="button"
            className={styles.previous}
            aria-label="Previous step"
            disabled={!previous}
            onClick={() => previous && open(previous.id)}
          >
            <CircleArrow name="arrow-left" />
          </button>
          <button type="button" className={styles.place} popoverTarget={listId}>
            <Meta as="span">
              Step {at + 1} of {steps.length}
            </Meta>
            <span className={styles.title}>{step.title}</span>
          </button>
          {next ? (
            <PrimaryButton onClick={() => open(next.id)}>
              {at === 0 ? "Begin" : "Next"} <Icon name="arrow-right" />
            </PrimaryButton>
          ) : (
            <span className={styles.end} />
          )}
        </div>
      </div>
    </>
  );
}

const ways = [
  { value: "steps", text: "Step by step" },
  { value: "page", text: "All on one page" },
] as const;

/** The two ways to read. The choice holds for every lesson. */
export function ReadingChoice() {
  const reading = useSetting("reading");
  return (
    <div className={styles.choice} role="group" aria-label="How do you want to read?">
      {ways.map(({ value, text }) => (
        <button
          key={value}
          type="button"
          aria-pressed={reading === value}
          onClick={() => setSetting("reading", value)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
