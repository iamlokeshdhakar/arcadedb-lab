"use client";

import { OutlineButton, PrimaryButton } from "@/components/ui/Actions";
import { Icon } from "@/components/ui/Icon";
import { lessonState, setCompleted } from "./store";
import { progressStore, useProgress } from "./useProgress";
import styles from "./Progress.module.css";

const words = {
  visited: "Opened",
  completed: "Completed",
  updated: "Updated since you completed it",
} as const;

/** A short word beside a lesson. It says nothing before the first visit. */
export function LessonMark({ id, revision }: { id: string; revision: number }) {
  const state = lessonState(useProgress(), id, revision);
  if (state === "new") return null;
  return (
    <span className={styles.mark}>
      {state === "completed" ? <Icon name="check" size={14} /> : null}
      {words[state]}
    </span>
  );
}

interface LevelProgressProps {
  /** Lessons with a text only. A planned lesson cannot be completed. */
  lessons: { id: string; revision: number }[];
  /** All lessons, planned ones included. */
  total: number;
}

export function LevelProgress({ lessons, total }: LevelProgressProps) {
  const progress = useProgress();
  const done = lessons.filter(
    (lesson) => lessonState(progress, lesson.id, lesson.revision) === "completed",
  ).length;
  const share = lessons.length === 0 ? 0 : done / lessons.length;
  return (
    <div className={styles.level}>
      <p>
        {lessons.length === 0 ? (
          <>
            <strong>0</strong> of {total} lessons written yet
          </>
        ) : (
          <>
            <strong>{done}</strong> of {lessons.length} {lessons.length < total ? "written " : ""}
            {lessons.length === 1 ? "lesson" : "lessons"} done
          </>
        )}
      </p>
      <span className={styles.track} aria-hidden="true">
        <span style={{ width: `${share * 100}%` }} />
      </span>
    </div>
  );
}

export function CompleteLesson({ id, revision }: { id: string; revision: number }) {
  const state = lessonState(useProgress(), id, revision);
  const save = (value: number | null) =>
    progressStore.write(setCompleted(progressStore.read(), id, value, new Date().toISOString()));
  return (
    <div className={styles.complete}>
      {state === "completed" ? (
        <OutlineButton onClick={() => save(null)}>Mark as not completed</OutlineButton>
      ) : (
        <PrimaryButton onClick={() => save(revision)}>Mark as completed</PrimaryButton>
      )}
      <p role="status">
        {state === "completed" ? "Completed. It is saved in this browser." : null}
        {state === "updated" ? "This lesson was updated since you completed it." : null}
      </p>
    </div>
  );
}
