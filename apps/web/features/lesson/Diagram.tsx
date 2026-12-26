import type { ReactNode } from "react";
import { Pill } from "@/components/ui/Pill";
import styles from "./Lesson.module.css";

interface DiagramProps {
  title: string;
  /** "exact" follows the real layout. "simplified" leaves something out. */
  kind: "exact" | "simplified";
  /** The same information in words, always visible. */
  description: string;
  children: ReactNode;
}

export function Diagram({ title, kind, description, children }: DiagramProps) {
  return (
    <figure className={styles.diagram}>
      <div className={styles.drawing} aria-hidden="true">
        {children}
      </div>
      <figcaption>
        <span className={styles.exampleTitle}>{title}</span>
        <Pill icon="model">{kind === "exact" ? "Real layout" : "Simplified drawing"}</Pill>
        <span className={styles.description}>{description}</span>
      </figcaption>
    </figure>
  );
}

/** A small drawing for the template fixture, in the style of the design system. */
export function SlotReuse() {
  const steps = [
    { label: "Before", slot: "A", tone: "used" },
    { label: "Deleted", slot: "free", tone: "free" },
    { label: "Inserted", slot: "B", tone: "new" },
  ] as const;
  return (
    <div className={styles.slots}>
      {steps.map((step) => (
        <div key={step.label}>
          <span className={styles.slotLabel}>{step.label}</span>
          <span className={styles.slot}>slot 0</span>
          <span className={styles.slot} data-tone={step.tone}>
            slot 1: {step.slot}
          </span>
          <span className={styles.slot}>slot 2</span>
        </div>
      ))}
    </div>
  );
}
