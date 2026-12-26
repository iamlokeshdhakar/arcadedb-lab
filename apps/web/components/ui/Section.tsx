import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { Rings } from "./Rings";
import styles from "./Section.module.css";
import { Intro, LabelRow, PageTitle, SectionTitle } from "./Text";
import type { Tone } from "./tone";

interface HeroProps {
  label: ReactNode;
  note?: ReactNode;
  title: string;
  light?: string | undefined;
  lead?: ReactNode;
  /** A tint fills the hero. Without one it stays on the page color. */
  tone?: Tone;
  /** A line drawing at the right, with rings on a tint. The lead then moves under the title. */
  art?: ReactNode;
  /** The words at the foot, joined with arrows. */
  steps?: string[];
  /** A shorter title area, for pages whose content should start early. */
  compact?: boolean;
  children?: ReactNode;
}

/** The top of every page. */
export function Hero({ label, note, title, light, lead, tone, art, steps, compact, children }: HeroProps) {
  const text = lead ? <Intro>{lead}</Intro> : null;
  return (
    <header className={compact ? `${styles.hero} ${styles.compact}` : styles.hero} data-tone={tone}>
      {tone && art ? <Rings className={styles.rings} /> : null}
      <div className={styles.inner}>
        <LabelRow label={label} note={note} />
        <div className={styles.head}>
          <div className={styles.headText}>
            <PageTitle light={light}>{title}</PageTitle>
            {art ? text : null}
          </div>
          {art ? <div className={styles.art}>{art}</div> : text}
        </div>
        {children}
        {steps ? (
          <div className={styles.steps}>
            <p>
              {steps.map((step, index) => (
                <span key={step}>
                  {index > 0 ? <Icon name="arrow-right" size={14} /> : null}
                  {step}
                </span>
              ))}
            </p>
            <Icon name="asterisk" size={24} />
          </div>
        ) : null}
      </div>
    </header>
  );
}

interface SectionProps {
  id: string;
  label: ReactNode;
  note?: ReactNode;
  title: string;
  light?: string | undefined;
  /** Sits at the right of the title, for example a link or a progress bar. */
  aside?: ReactNode;
  tone?: Tone;
  children: ReactNode;
}

/** A numbered section across the whole window. */
export function Section({ id, label, note, title, light, aside, tone, children }: SectionProps) {
  return (
    <section className={styles.section} data-tone={tone} aria-labelledby={id}>
      <div className={styles.inner}>
        <LabelRow label={label} note={note} />
        <div className={styles.head}>
          <SectionTitle id={id} light={light}>
            {title}
          </SectionTitle>
          {aside ? <div className={styles.aside}>{aside}</div> : null}
        </div>
        {children}
      </div>
    </section>
  );
}

/** Numbers under one line, split by thin rules. */
export function Facts({ items }: { items: { label: string; value: string; note: string }[] }) {
  return (
    <dl className={styles.facts}>
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd className={styles.value}>{item.value}</dd>
          <dd>{item.note}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A label above its content, side by side when there is room. */
export function Details({ items }: { items: { term: string; content: ReactNode }[] }) {
  return (
    <dl className={styles.details}>
      {items.map((item) => (
        <div key={item.term}>
          <dt>{item.term}</dt>
          <dd>{item.content}</dd>
        </div>
      ))}
    </dl>
  );
}
