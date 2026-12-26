"use client";

import { useEffect, useState, type Ref } from "react";
import { OutlineButton, PrimaryButton } from "@/components/ui/Actions";
import { Icon } from "@/components/ui/Icon";
import { Meta, RichText } from "@/components/ui/Text";
import styles from "./Panel.module.css";
import { Further } from "./PartPanel";
import { ProofNote } from "./ProofNote";
import type { ArchitectureData, FlowData } from "./types";

/** Long enough to read a step of three sentences. */
const pause = 7000;

interface FlowPanelProps {
  flow: FlowData;
  sources: ArchitectureData["sources"];
  step: number;
  heading: Ref<HTMLHeadingElement>;
  onStep: (step: number) => void;
  onClose: () => void;
}

export function FlowPanel({ flow, sources, step, heading, onStep, onClose }: FlowPanelProps) {
  const [playing, setPlaying] = useState(false);
  const last = flow.steps.length - 1;
  const running = playing && step < last;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => onStep(step + 1), pause);
    return () => clearTimeout(timer);
  }, [running, step, onStep]);

  /** A step that the reader takes by hand ends the playing. */
  const go = (next: number) => {
    setPlaying(false);
    onStep(next);
  };
  const now = flow.steps[step];
  if (!now) return null;
  return (
    <>
      <div className={styles.top}>
        <Meta>Step by step</Meta>
        <button type="button" className={styles.close} aria-label="Close the steps" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <h3 ref={heading} tabIndex={-1} className={styles.title}>
        {flow.question}
      </h3>
      <ol className={styles.steps}>
        {flow.steps.map((entry, index) => (
          <li key={entry.title}>
            <button
              type="button"
              aria-label={`Step ${index + 1}: ${entry.title}`}
              aria-current={index === step ? "step" : undefined}
              data-past={index < step ? "" : undefined}
              onClick={() => go(index)}
            >
              {index + 1}
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.now} aria-live="polite">
        <Meta>
          Step {step + 1} of {flow.steps.length}
        </Meta>
        <h4>{now.title}</h4>
        <p>
          <RichText>{now.text}</RichText>
        </p>
      </div>
      <ProofNote key={step} proof={now.proof} sources={sources} />
      <div className={styles.controls}>
        <OutlineButton disabled={step === 0} onClick={() => go(step - 1)}>
          Back
        </OutlineButton>
        <PrimaryButton onClick={() => go(step === last ? 0 : step + 1)}>
          {step === last ? "Start again" : "Next step"}
        </PrimaryButton>
        {step === last ? null : (
          <OutlineButton onClick={() => setPlaying(!running)}>{running ? "Pause" : "Play"}</OutlineButton>
        )}
      </div>
      {step === last ? <Further lessons={flow.lessons} /> : null}
    </>
  );
}
