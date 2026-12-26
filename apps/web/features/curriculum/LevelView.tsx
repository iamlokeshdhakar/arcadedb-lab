import Link from "next/link";
import type { ReactNode } from "react";
import { Art } from "@/components/ui/Art";
import { audienceRange } from "@/components/ui/Pill";
import { Details, Hero, Section } from "@/components/ui/Section";
import { Label } from "@/components/ui/Text";
import { UpNext } from "@/components/ui/UpNext";
import { LabTiles } from "@/features/labs/LabTiles";
import { LevelProgress } from "@/features/progress/ProgressMarks";
import { library } from "@/lib/content";
import { levelHref } from "@/lib/links";
import { plural } from "@/lib/text";
import { isOnShow } from "@lab/content-schema";
import type { LevelNode } from "@lab/content-schema/node";
import styles from "./Curriculum.module.css";
import { LessonRows } from "./LessonRows";
import { artOf, tintAt } from "./look";

/** One level or track: its goal, its lessons, its labs and what comes before and after. */
export function LevelView({ level, children }: { level: LevelNode; children?: ReactNode }) {
  const { curriculum, lessons, labs } = library();
  const ready = level.lessons
    .filter((node) => isOnShow(node.status))
    .map((node) => ({ id: node.id, revision: lessons.get(node.id)?.revision ?? 1 }));
  const before = level.buildsOn.flatMap((id) => curriculum.find((candidate) => candidate.id === id) ?? []);
  const position = curriculum.indexOf(level);
  const next = curriculum[position + 1];
  const used = new Set(
    level.lessons.flatMap((node) => lessons.get(node.id)?.labs.map((entry) => entry.lab) ?? []),
  );
  const levelLabs = labs.filter((lab) => used.has(lab.id));
  const goal = levelLabs.length > 0 ? "03" : "02";

  return (
    <>
      <Hero
        tone={tintAt(position)}
        label={level.kind === "track" ? `Track ${level.number}` : `Level ${level.number}`}
        note={audienceRange(level.lessons.map((lesson) => lesson.audience))}
        title={level.title}
        light={level.tagline}
        lead={level.outcome}
        art={<Art name={artOf(level.id)} size={200} />}
        steps={[
          plural(level.modules.length, "module"),
          plural(level.lessons.length, "lesson"),
          plural(levelLabs.length, "lab"),
        ]}
      />
      <Section
        id="lessons"
        label="01 / The lessons"
        title="Module by module"
        light="Each names what it builds on"
        aside={<LevelProgress lessons={ready} total={level.lessons.length} />}
      >
        {children}
        {level.modules.map((module) => (
          <div key={module.id} className={styles.module}>
            <Label as="h3">
              {module.number} / {module.title}
            </Label>
            <LessonRows nodes={module.lessons} label={module.title} />
          </div>
        ))}
      </Section>
      {levelLabs.length > 0 ? (
        <Section
          id="labs"
          tone="night"
          label="02 / The labs"
          note={plural(levelLabs.length, "lab")}
          title="Then see it happen"
          light={`In the labs of this ${level.kind === "track" ? "track" : "level"}`}
        >
          <LabTiles labs={levelLabs} />
        </Section>
      ) : null}
      <Section
        id="goal"
        tone="soft"
        label={`${goal} / Before and after`}
        title="Know where you stand"
        light="And when you are done"
      >
        <Details
          items={[
            {
              term: "Builds on",
              content:
                before.length === 0
                  ? "Nothing. You can start here."
                  : before.map((item, index) => (
                      <span key={item.id}>
                        {index > 0 ? ", " : null}
                        <Link href={levelHref(item.id)}>
                          {item.number} {item.title}
                        </Link>
                      </span>
                    )),
            },
            { term: "Final check", content: level.completionCheck },
          ]}
        />
      </Section>
      {next ? (
        <UpNext
          href={levelHref(next.id)}
          label={`Up next / ${next.number}`}
          title={next.title}
          light={next.tagline}
        />
      ) : null}
    </>
  );
}
