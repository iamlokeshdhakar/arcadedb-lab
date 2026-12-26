import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import styles from "./Actions.module.css";

interface ActionLinkProps {
  href: string;
  children: ReactNode;
  arrow?: IconName;
}

/** The aubergine pill. One per view. */
export function PrimaryLink({ href, children, arrow = "arrow-up-right" }: ActionLinkProps) {
  return (
    <Link href={href} className={styles.primary}>
      {children}
      <span className={styles.circle}>
        <Icon name={arrow} />
      </span>
    </Link>
  );
}

export function PrimaryButton({ children, ...rest }: ComponentProps<"button">) {
  return (
    <button type="button" className={`${styles.primary} ${styles.compact}`} {...rest}>
      {children}
    </button>
  );
}

export function OutlineButton({ children, ...rest }: ComponentProps<"button">) {
  return (
    <button type="button" className={styles.outline} {...rest}>
      {children}
    </button>
  );
}

/** A 13 px underlined link. Links to another site open there and say so. */
export function TextLink({ href, children, arrow = "arrow-up-right" }: ActionLinkProps) {
  const content = (
    <>
      {arrow === "arrow-left" ? <Icon name={arrow} size={14} /> : null}
      <span className={styles.linkText}>{children}</span>
      {arrow === "arrow-left" ? null : <Icon name={arrow} size={14} />}
    </>
  );
  if (/^https?:/.test(href)) {
    return (
      <a href={href} className={styles.link} rel="noreferrer">
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={styles.link}>
      {content}
    </Link>
  );
}

/** Marks a card or row that is a link as a whole. The large one closes a page. */
export function CircleArrow({ name = "arrow-up-right", large }: { name?: IconName; large?: boolean }) {
  return (
    <span className={large ? `${styles.circleArrow} ${styles.large}` : styles.circleArrow}>
      <Icon name={name} size={large ? 28 : 18} />
    </span>
  );
}
