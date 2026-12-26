"use client";

import { useId, useState, type ReactNode } from "react";
import { TextLink } from "@/components/ui/Actions";
import { Icon } from "@/components/ui/Icon";
import { Pill } from "@/components/ui/Pill";
import { Row, Rows } from "@/components/ui/Rows";
import { Label, Meta, Pair } from "@/components/ui/Text";
import { LessonMark } from "@/features/progress/ProgressMarks";
import { plural, twoDigits } from "@/lib/text";
import styles from "./Curriculum.module.css";

/** Only what the list shows, because all of it travels to the browser. */
export interface BrowserLesson {
  id: string;
  href: string;
  number: string;
  title: string;
  outcome: string;
  audience: "beginner" | "intermediate" | "advanced";
  revision: number;
  planned: boolean;
}

export interface BrowserLevel {
  href: string;
  number: string;
  title: string;
  light?: string | undefined;
  outcome: string;
  audience: string;
  modules: { number: string; title: string; lessons: BrowserLesson[] }[];
}

const audiences = [
  { value: "all", text: "All" },
  { value: "beginner", text: "Beginner" },
  { value: "intermediate", text: "Intermediate" },
  { value: "advanced", text: "Advanced" },
] as const;

/** Every level with its lessons, one press away, and two ways to narrow them. */
export function LevelBrowser({ levels, progress }: { levels: BrowserLevel[]; progress: ReactNode }) {
  const field = useId();
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState<(typeof audiences)[number]["value"]>("all");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const filtering = words.length > 0 || audience !== "all";

  const matches = (lesson: BrowserLesson) => {
    const text = `${lesson.number} ${lesson.title} ${lesson.outcome}`.toLowerCase();
    return (audience === "all" || lesson.audience === audience) && words.every((word) => text.includes(word));
  };
  const shown = levels
    .map((level) => ({
      ...level,
      modules: level.modules
        .map((module) => ({ ...module, lessons: module.lessons.filter(matches) }))
        .filter((module) => module.lessons.length > 0),
    }))
    .filter((level) => level.modules.length > 0);
  const count = (level: BrowserLevel) =>
    level.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const total = shown.reduce((sum, level) => sum + count(level), 0);

  return (
    <>
      <div className={styles.tools}>
        <div>
          <label htmlFor={field}>Find a lesson</label>
          <input
            id={field}
            type="search"
            placeholder="For example: bucket, MATCH, 4.3"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <fieldset>
          <legend>For whom?</legend>
          <div className={styles.chips}>
            {audiences.map(({ value, text }) => (
              <button
                key={value}
                type="button"
                aria-pressed={audience === value}
                onClick={() => setAudience(value)}
              >
                {text}
              </button>
            ))}
          </div>
        </fieldset>
        {progress}
      </div>
      <p role="status" className={filtering ? styles.status : "visually-hidden"}>
        {!filtering
          ? null
          : total === 0
            ? "No lesson fits. Try a shorter word or another audience."
            : `${plural(total, "lesson")} in ${plural(shown.length, "level")}.`}
      </p>
      <ul className={styles.levels}>
        {shown.map((level, index) => (
          // A new key opens every level with a match, and closes them again afterwards.
          <li key={`${level.href} ${filtering}`}>
            <details className={styles.level} open={filtering || index === 0}>
              <summary>
                <span className={styles.number}>{twoDigits(level.number)}</span>
                <div>
                  <h3 className={styles.levelTitle}>
                    <Pair light={level.light}>{level.title}</Pair>
                  </h3>
                  <p className={styles.levelText}>{level.outcome}</p>
                </div>
                <span className={styles.levelNote}>
                  <Meta as="span">{level.audience}</Meta>
                  <span>{plural(count(level), "lesson")}</span>
                </span>
                <span className={styles.toggle}>
                  <Icon name="plus" size={18} />
                  <Icon name="minus" size={18} />
                </span>
              </summary>
              <div className={styles.levelBody}>
                {level.modules.map((module) => (
                  <div key={module.number} className={styles.module}>
                    <Label as="span">
                      {module.number} / {module.title}
                    </Label>
                    <Rows label={module.title}>
                      {module.lessons.map((lesson) => (
                        <Row
                          key={lesson.id}
                          href={lesson.href}
                          number={lesson.number}
                          title={lesson.title}
                          text={`${lesson.outcome}.`}
                          aside={
                            <>
                              <LessonMark id={lesson.id} revision={lesson.revision} />
                              {lesson.planned ? (
                                <Pill icon="planned" open>
                                  Planned
                                </Pill>
                              ) : null}
                            </>
                          }
                        />
                      ))}
                    </Rows>
                  </div>
                ))}
                <TextLink href={level.href}>
                  {level.number === "S" ? "Go to the source-code track" : `Go to level ${level.number}`}
                </TextLink>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
