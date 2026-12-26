"use client";

import { useEffect } from "react";
import { recordVisit, type LastPosition } from "./store";
import { progressStore } from "./useProgress";

export type LessonAddress = Omit<LastPosition, "section">;

/** Remembers that a lesson was opened and, for a written one, the step that was read last. */
export function saveVisit({ id, href, number, title }: LessonAddress, section?: LastPosition["section"]) {
  progressStore.write(
    recordVisit(
      progressStore.read(),
      { id, href, number, title, ...(section && { section }) },
      new Date().toISOString(),
    ),
  );
}

export function LessonTracker({ lesson }: { lesson: LessonAddress }) {
  const { id, href, number, title } = lesson;
  useEffect(() => saveVisit({ id, href, number, title }), [id, href, number, title]);
  return null;
}
