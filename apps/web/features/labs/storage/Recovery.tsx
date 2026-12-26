import type { Files } from "@lab/lab-schema";
import frame from "../frame/Frame.module.css";
import styles from "./Storage.module.css";

/** What the server wrote when it started again after a crash. */
export function Recovery({ files: { recovery } }: { files: Files }) {
  if (recovery.length === 0) return null;
  return (
    <section className={frame.panel} aria-label="The recovery">
      <h3>What the server wrote at the start</h3>
      <ul className={styles.recovery}>
        {recovery.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
