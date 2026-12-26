"use client";

import { useEffect, useState } from "react";
import { timeLeft, type TimeLeft } from "@/lib/release";
import styles from "./Launch.module.css";

const units = ["days", "hours", "minutes", "seconds"] as const;

/** The first picture has no numbers, because the page is made long before someone opens it. */
export function Countdown() {
  const [left, setLeft] = useState<TimeLeft | null | undefined>(undefined);
  useEffect(() => {
    const read = () => setLeft(timeLeft(Date.now()));
    const first = setTimeout(read);
    const timer = setInterval(read, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  if (left === null) {
    return (
      <p className={styles.open} role="status">
        {/* A full load, so that the server decides again what this address shows. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        The lab is open. <a href="/">Start learning</a>
      </p>
    );
  }
  return (
    <dl className={styles.clock} role="timer" aria-label="Time until the lab opens">
      {units.map((unit) => (
        <div key={unit}>
          <dt>{left?.[unit] === 1 ? unit.slice(0, -1) : unit}</dt>
          <dd>{left ? String(left[unit]).padStart(2, "0") : "--"}</dd>
        </div>
      ))}
    </dl>
  );
}
