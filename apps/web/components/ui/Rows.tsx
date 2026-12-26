import Link from "next/link";
import type { ReactNode } from "react";
import { CircleArrow } from "./Actions";
import { Icon } from "./Icon";
import styles from "./Rows.module.css";
import { Pair } from "./Text";

export function Rows({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className={styles.rows} aria-label={label}>
      {children}
    </ul>
  );
}

interface RowProps {
  /** Without an address the row is plain text, for things that do not exist yet. */
  href?: string;
  number?: string;
  title: string;
  light?: string | undefined;
  text?: ReactNode;
  aside?: ReactNode;
  /** A large number and a circle, for the main list of a page. */
  large?: boolean;
}

/** One line of a list between thin rules. The whole row is the target of its link. */
export function Row({ href, number, title, light, text, aside, large = false }: RowProps) {
  const heading = large ? <Pair light={light}>{title}</Pair> : title;
  return (
    <li
      className={[styles.row, number ? "" : styles.unnumbered, large ? styles.large : ""].join(" ")}
      data-link={href ? "" : undefined}
    >
      {number ? <span className={styles.number}>{number}</span> : null}
      <div className={styles.body}>
        <p className={styles.title}>{href ? <Link href={href}>{heading}</Link> : heading}</p>
        {!large && light ? <p className={styles.sub}>{light}.</p> : null}
        {text ? <p className={styles.text}>{text}</p> : null}
      </div>
      {aside ? <div className={styles.aside}>{aside}</div> : null}
      {href ? (
        <span className={styles.arrow}>{large ? <CircleArrow /> : <Icon name="arrow-up-right" />}</span>
      ) : null}
    </li>
  );
}
