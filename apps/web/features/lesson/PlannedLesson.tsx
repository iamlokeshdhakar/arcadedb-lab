import Link from "next/link";
import { TextLink } from "@/components/ui/Actions";
import { Art } from "@/components/ui/Art";
import { audienceLabel, Pill, StatusPill } from "@/components/ui/Pill";
import { Details, Hero, Section } from "@/components/ui/Section";
import { UpNext } from "@/components/ui/UpNext";
import { artOf, tintAt } from "@/features/curriculum/look";
import { LessonTracker } from "@/features/progress/LessonTracker";
import { hrefOf, library, type LessonPlace } from "@/lib/content";
import { plain, plural } from "@/lib/text";
import { GoodToKnow, LessonLinks, LevelDisclosure, Outcomes } from "./LessonParts";
import styles from "./Lesson.module.css";

/** What is known about a lesson before it is written. It must not look finished. */
export function PlannedLesson({ place }: { place: LessonPlace }) {
  const { lesson, node, level, moduleTitle, previous, next } = place;
  const { order, lessons, labs, curriculum } = library();
  const usedBy = order.filter((other) => lessons.get(other.id)?.prerequisites.includes(lesson.id));
  const planned = labs.filter((lab) => lesson.labs.some((entry) => entry.lab === lab.id));

  return (
    <article>
      <LessonTracker
        lesson={{ id: node.id, href: hrefOf(node), number: node.number, title: plain(node.title) }}
      />
      <Hero
        compact
        tone={tintAt(curriculum.indexOf(level))}
        label={`${node.number} / ${moduleTitle}`}
        note={`Lesson ${level.lessons.indexOf(node) + 1} of ${level.lessons.length}`}
        title={plain(lesson.title)}
        lead={
          <>
            <strong>This lesson isn’t written yet.</strong> Below is its plan. Its content has not been
            checked, so don’t rely on it yet.
          </>
        }
        art={<Art name={artOf(level.id)} size={200} />}
      >
        <div className={styles.opening}>
          <Outcomes outcomes={lesson.outcomes} />
          <GoodToKnow
            items={[
              {
                term: "State",
                content: <StatusPill status={lesson.status} />,
              },
              { term: "For", content: <Pill>{audienceLabel(lesson.audience)}</Pill> },
              { term: "Research so far", content: researchState(lesson.basis) },
            ]}
          />
        </div>
      </Hero>
      <Section
        id="plan"
        label="01 / The plan"
        title="Where it belongs"
        light="Before it, after it, beside it"
        aside={
          previous ? (
            <TextLink href={hrefOf(previous)} arrow="arrow-left">
              Previous: {plain(previous.title)}
            </TextLink>
          ) : null
        }
      >
        <Details
          items={[
            {
              term: "Builds on",
              content: <LessonLinks ids={lesson.prerequisites} none="Nothing. You can start here." />,
            },
            {
              term: "Leads to",
              content: (
                <LessonLinks ids={usedBy.map((other) => other.id)} none="No other lesson depends on it." />
              ),
            },
            {
              term: "Planned labs",
              content:
                planned.length === 0
                  ? "None."
                  : planned.map((lab, index) => (
                      <span key={lab.id}>
                        {index > 0 ? ", " : null}
                        <Link href={`/labs/${lab.id}`}>{lab.title}</Link>
                      </span>
                    )),
            },
          ]}
        />
      </Section>
      <LevelDisclosure place={place} />
      {next ? (
        <UpNext href={hrefOf(next)} label={`Next lesson / ${next.number}`} title={plain(next.title)} />
      ) : null}
    </article>
  );
}

function researchState(basis: LessonPlace["lesson"]["basis"]): string {
  const parts: string[] = [];
  if (basis.findings.length > 0) {
    parts.push(
      `${plural(basis.findings.length, "finding")} from reading the docs and the code (${basis.findings.join(", ")}).`,
    );
  }
  if (basis.needsResearch) parts.push("More research is needed before writing.");
  if (basis.generalTheory) parts.push("General database theory, which still needs a source.");
  return parts.join(" ");
}
