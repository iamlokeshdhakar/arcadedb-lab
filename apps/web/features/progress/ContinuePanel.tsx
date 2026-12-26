"use client";

import Link from "next/link";
import { CircleArrow, OutlineButton } from "@/components/ui/Actions";
import { Label } from "@/components/ui/Text";
import { progressStore, useProgress } from "./useProgress";
import styles from "./Progress.module.css";

export function ContinuePanel({ start }: { start: { href: string; number: string; title: string } }) {
  const { last } = useProgress();
  const target = last ?? start;
  const href = last?.section ? `${last.href}#${last.section.id}` : target.href;
  return (
    <section className={styles.continue} aria-labelledby="continue" data-tone="cobalt">
      <h2 id="continue" className={styles.continueLabel}>
        <Label as="span">{last ? "Continue where you stopped" : "Begin here"}</Label>
      </h2>
      <Link href={href} className={styles.continueLink}>
        <span>
          <span className={styles.continueTitle}>{target.title}.</span>
          <span className={styles.continueNote}>
            Lesson {target.number}
            {last?.section ? `, at “${last.section.title}”` : ""}
          </span>
        </span>
        <CircleArrow name="arrow-right" large />
      </Link>
      <div className={styles.continueFoot}>
        <p>Progress stays in this browser. Clearing its data removes it.</p>
        {last ? (
          <OutlineButton
            onClick={() => {
              if (window.confirm("Clear your progress in this browser? This can't be undone."))
                progressStore.clear();
            }}
          >
            Clear progress
          </OutlineButton>
        ) : null}
      </div>
    </section>
  );
}
