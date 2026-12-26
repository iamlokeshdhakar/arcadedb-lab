import type { ReactNode } from "react";
import styles from "./Banner.module.css";
import type { Tone } from "./tone";

/** One friendly line at the top of a page, with a link beside it. */
export function Banner({
  children,
  link,
  tone = "lilac",
}: {
  children: ReactNode;
  link?: ReactNode;
  tone?: Tone;
}) {
  return (
    <div className={styles.banner} data-tone={tone}>
      <p>{children}</p>
      {link}
    </div>
  );
}
