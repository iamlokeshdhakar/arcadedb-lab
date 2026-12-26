import { TextLink } from "@/components/ui/Actions";
import { Banner } from "@/components/ui/Banner";
import { audienceRange } from "@/components/ui/Pill";
import { Row, Rows } from "@/components/ui/Rows";
import { Hero, Section } from "@/components/ui/Section";
import { LevelBrowser, type BrowserLevel } from "@/features/curriculum/LevelBrowser";
import { PathCards } from "@/features/curriculum/PathCards";
import { LevelProgress } from "@/features/progress/ProgressMarks";
import { hrefOf, library, showDevContent } from "@/lib/content";
import { levelHref } from "@/lib/links";
import { plain, plural } from "@/lib/text";
import { isOnShow } from "@lab/content-schema";
import styles from "./learn.module.css";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Learn ArcadeDB, level by level",
  description:
    "Lessons on ArcadeDB in order, from what a database does to graphs, indexes, transactions, storage and clusters. Pick a level or follow a path.",
  path: "/learn",
});

export default function LearnPage() {
  const { curriculum, order, lessons, resolvedPaths } = library();
  const fixtures = [...lessons.values()].filter((lesson) => lesson.dev);
  const count = curriculum.filter((level) => level.kind === "level").length;
  const ready = order
    .filter((node) => isOnShow(node.status))
    .map((node) => ({ id: node.id, revision: lessons.get(node.id)?.revision ?? 1 }));
  const levels = curriculum.map((level): BrowserLevel => ({
    href: levelHref(level.id),
    number: level.number,
    title: level.title,
    light: level.tagline,
    outcome: level.outcome,
    audience: audienceRange(level.lessons.map((lesson) => lesson.audience)),
    modules: level.modules.map((module) => ({
      number: module.number,
      title: module.title,
      lessons: module.lessons.map((node) => ({
        id: node.id,
        href: hrefOf(node),
        number: node.number,
        title: plain(node.title),
        outcome: plain(lessons.get(node.id)?.outcomes[0] ?? ""),
        audience: node.audience,
        revision: lessons.get(node.id)?.revision ?? 1,
        planned: !isOnShow(node.status),
      })),
    })),
  }));
  const foundations = resolvedPaths[0];

  return (
    <>
      <Hero
        label="The levels"
        note={`${count} levels and a source track`}
        title="Start with the basics"
        light="Then read the code"
        lead="Levels are a guide and never a lock. Open any lesson, and it names what it builds on."
      >
        {foundations ? (
          <Banner link={<TextLink href={`/learn/paths/${foundations.id}`}>See the path</TextLink>}>
            <strong>New to databases?</strong> The {foundations.title} path has the{" "}
            {plural(foundations.lessons.length, "lesson")} to begin with.
          </Banner>
        ) : null}
      </Hero>
      <section className={styles.levels} aria-labelledby="levels">
        <h2 id="levels" className="visually-hidden">
          All levels
        </h2>
        <LevelBrowser levels={levels} progress={<LevelProgress lessons={ready} total={order.length} />} />
      </section>
      <Section
        id="paths"
        tone="soft"
        label="Paths"
        note="The same lessons, filtered"
        title="Come with a job"
        light="Take only what it needs"
      >
        <PathCards />
      </Section>
      {showDevContent && fixtures.length > 0 ? (
        <Section id="fixtures" label="Development only" title="Template fixtures">
          <Rows label="Template fixtures">
            {fixtures.map((lesson) => (
              <Row
                key={lesson.id}
                href={`/dev/${lesson.id}`}
                title={lesson.title}
                text="Never part of a production build."
              />
            ))}
          </Rows>
        </Section>
      ) : null}
    </>
  );
}
