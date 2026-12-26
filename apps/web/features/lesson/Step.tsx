import type { ReactNode } from "react";
import { LabelRow, SectionTitle } from "@/components/ui/Text";
import type { Tone } from "@/components/ui/tone";
import styles from "./Lesson.module.css";

interface StepFrameProps {
  id: string;
  label: string;
  note: string;
  tone?: Tone | undefined;
  children: ReactNode;
}

/** The frame of a step. Its first child is the heading, the second one the content. */
export function StepFrame({ id, label, note, tone, children }: StepFrameProps) {
  return (
    <section className={styles.step} data-step={id} data-tone={tone} aria-labelledby={id}>
      <LabelRow label={label} note={note} />
      <div className={styles.split}>{children}</div>
    </section>
  );
}

interface StepProps extends StepFrameProps {
  title: string;
  light?: string;
}

export function Step({ title, light, children, ...frame }: StepProps) {
  return (
    <StepFrame {...frame}>
      <SectionTitle id={frame.id} light={light}>
        {title}
      </SectionTitle>
      <div className={styles.prose}>{children}</div>
    </StepFrame>
  );
}
