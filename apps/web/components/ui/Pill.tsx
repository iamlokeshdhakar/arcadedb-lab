import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import styles from "./Pill.module.css";
import type { Tone } from "./tone";

interface PillProps {
  children: ReactNode;
  icon?: IconName;
  /** A dashed line marks what does not exist yet or is not verified. */
  open?: boolean;
  /** A color supports the word. It never replaces it. */
  tone?: Tone | undefined;
}

export function Pill({ children, icon, open = false, tone }: PillProps) {
  return (
    <span className={open ? `${styles.pill} ${styles.open}` : styles.pill} data-tone={tone}>
      {icon ? <Icon name={icon} size={14} /> : null}
      {children}
    </span>
  );
}

const statusText = {
  planned: "Planned",
  draft: "In progress",
  "in-review": "Awaiting second check",
  published: "Published",
} as const;

export function StatusPill({ status }: { status: keyof typeof statusText }) {
  if (status === "published") return null;
  return (
    <Pill icon="planned" open>
      {statusText[status]}
    </Pill>
  );
}

const audienceText = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
} as const;

export function audienceLabel(audience: keyof typeof audienceText): string {
  return audienceText[audience];
}

const modes = {
  simulation: { text: "Simulation", icon: "model" },
  real: { text: "Real ArcadeDB", icon: "database" },
  hybrid: { text: "Real, with a drawing", icon: "mixed" },
} as const;

export function modeText(mode: keyof typeof modes): string {
  return modes[mode].text;
}

export function ModePill({ mode, planned = false }: { mode: keyof typeof modes; planned?: boolean }) {
  return (
    <Pill icon={modes[mode].icon} open={planned}>
      {planned ? `Planned mode: ${modes[mode].text}` : modes[mode].text}
    </Pill>
  );
}

/** The range of a set of lessons, such as "Beginner to advanced". */
export function audienceRange(audiences: (keyof typeof audienceText)[]): string {
  const found = (Object.keys(audienceText) as (keyof typeof audienceText)[]).filter((name) =>
    audiences.includes(name),
  );
  const [first, last] = [found[0], found.at(-1)];
  if (!first || !last) return "";
  return first === last ? audienceText[first] : `${audienceText[first]} to ${last}`;
}

export function PillRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}
