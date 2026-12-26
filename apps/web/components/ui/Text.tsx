import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./Text.module.css";

/** Plain text in which `backticks` become code and [words](/path) become a link inside the lab. */
export function RichText({ children }: { children: string }) {
  return children.split(/(`[^`]*`|\[[^\]]*\]\(\/[^)\s]*\))/).map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    const middle = part.indexOf("](");
    return (
      <Link key={index} href={part.slice(middle + 2, -1)}>
        <RichText>{part.slice(1, middle)}</RichText>
      </Link>
    );
  });
}

/** The square stop. Use it on the logo and the page title only. */
export function Stop() {
  return <span className={styles.stop}>.</span>;
}

/** 01 / QUESTION */
export function Label({ children, as: Tag = "p" }: { children: ReactNode; as?: "p" | "span" | "h2" | "h3" }) {
  return <Tag className={styles.label}>{children}</Tag>;
}

export function Meta({ children, as: Tag = "p" }: { children: ReactNode; as?: "p" | "span" }) {
  return <Tag className={styles.meta}>{children}</Tag>;
}

export function LabelRow({ label, note }: { label: ReactNode; note?: ReactNode }) {
  return (
    <div className={styles.labelRow}>
      <Label>{label}</Label>
      {note ? <Meta>{note}</Meta> : null}
    </div>
  );
}

interface PairProps {
  /** Without a full stop. The title adds it. */
  children: string;
  /** The light second line, also without its full stop. */
  light?: string | undefined;
}

const ended = (text: string) => (/[.?!]$/.test(text) ? text : `${text}.`);

/** The bold and light lines of every heading. */
export function Pair({ children, light }: PairProps) {
  return (
    <>
      {ended(children)}
      {light ? <span className={styles.light}> {ended(light)}</span> : null}
    </>
  );
}

export function PageTitle({ children, light }: PairProps) {
  return (
    <h1 className={styles.pageTitle}>
      {children}
      <Stop />
      {light ? <span className={styles.light}> {ended(light)}</span> : null}
    </h1>
  );
}

export function SectionTitle({ children, light, id }: PairProps & { id?: string }) {
  return (
    <h2 className={styles.sectionTitle} id={id} tabIndex={id ? -1 : undefined}>
      <Pair light={light}>{children}</Pair>
    </h2>
  );
}

export function Intro({ children }: { children: ReactNode }) {
  return <p className={styles.intro}>{children}</p>;
}
