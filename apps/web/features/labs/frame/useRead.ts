"use client";

import { useEffect, useRef, useState } from "react";

interface Kept<T> {
  /** The database and its round that it came from. */
  of: string;
  key: string;
  value: T;
  before: T | null;
}

/**
 * Reads something from a live database, and again whenever the key changes. The last value stays until the next one
 * has come, and so does the one before it, for a comparison.
 */
export function useRead<T>(
  /** The database and its round, so that nothing stays from another scenario. Null while there is none. */
  of: string | null,
  key: string,
  /** The runner does one thing after the other, so a view waits until the last statement has ended. */
  busy: boolean,
  read: () => Promise<T>,
  fail: (error: unknown) => void,
): { value: T | null; before: T | null; fresh: boolean } {
  const [kept, setKept] = useState<Kept<T> | null>(null);
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    if (!of || busy) return;
    let current = true;
    latest.current().then(
      (value) => {
        if (!current) return;
        setKept((last) => ({ of, key, value, before: last?.of === of ? last.value : null }));
      },
      (error: unknown) => {
        if (current) fail(error);
      },
    );
    return () => {
      current = false;
    };
  }, [of, key, busy, fail]);
  return kept && kept.of === of
    ? { value: kept.value, before: kept.before, fresh: kept.key === key }
    : { value: null, before: null, fresh: false };
}
