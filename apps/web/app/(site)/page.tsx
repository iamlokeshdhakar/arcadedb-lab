import type { Metadata } from "next";
import Link from "next/link";
import { CircleArrow, PrimaryLink, TextLink } from "@/components/ui/Actions";
import { Art, type ArtName } from "@/components/ui/Art";
import { Row, Rows } from "@/components/ui/Rows";
import { Rings } from "@/components/ui/Rings";
import { Facts, Section } from "@/components/ui/Section";
import { Intro, Label, LabelRow, Meta, Pair, Stop } from "@/components/ui/Text";
import type { Tone } from "@/components/ui/tone";
import { ArchitectureBlock } from "@/features/architecture/HomeBlock";
import { PathCards } from "@/features/curriculum/PathCards";
import { EvidenceLabel } from "@/features/evidence/EvidenceLabel";
import { evidenceLabels, evidenceNames } from "@/features/evidence/labels";
import { LabTiles } from "@/features/labs/LabTiles";
import { ContinuePanel } from "@/features/progress/ContinuePanel";
import { hrefOf, library } from "@/lib/content";
import { levelHref } from "@/lib/links";
import { plain, plural, twoDigits } from "@/lib/text";
import { isOnShow } from "@lab/content-schema";
import styles from "./home.module.css";
import { JsonLd } from "@/features/seo/JsonLd";
import { pageMetadata, siteDescription, siteName, siteUrl } from "@/lib/site";

const homeTitle = "ArcadeDB Lab: learn ArcadeDB from the inside";

export const metadata: Metadata = {
  ...pageMetadata({ title: homeTitle, description: siteDescription, path: "/" }),
  title: { absolute: homeTitle },
};

interface Door {
  href: string;
  tone: Tone;
  label: string;
  art: ArtName;
  title: string;
  light: string;
  text: string;
}

export default function HomePage() {
  const { curriculum, order, labs, resolvedPaths, runs } = library();
  const open = labs.filter((lab) => lab.status === "available").length;
  const openLabs = open === labs.length ? "All open" : `${open} open, the rest are planned`;
  const modules = curriculum.flatMap((level) => level.modules);
  const ready = order.filter((lesson) => isOnShow(lesson.status));
  const waiting = ready.filter((lesson) => lesson.status === "in-review").length;
  const tested = new Set([...runs.values()].filter((run) => run.result === "pass").map((run) => run.example))
    .size;
  const first = order[0];
  const levels = curriculum.filter((level) => level.kind === "level").length;
  const foundations = resolvedPaths[0];

  const doors: Door[] = [
    {
      href: "/learn",
      tone: "paper",
      label: "New to ArcadeDB",
      art: "database",
      title: "Take the levels",
      light: "In order, or not",
      text: `${levels} levels, from the first record to a production cluster. Each lesson names what it builds on.`,
    },
    ...(foundations
      ? [
          {
            href: `/learn/paths/${foundations.id}`,
            tone: "lilac" as const,
            label: "Short on time",
            art: "graph" as const,
            title: "Pick a path",
            light: "And leave out the rest",
            text: `The ${foundations.title} path has ${plural(foundations.lessons.length, "lesson")}. Three more follow a job: building, running or reading the engine.`,
          },
        ]
      : []),
    {
      href: "/source",
      tone: "aubergine",
      label: "Rather read code",
      art: "code",
      title: "Open the source",
      light: "At one exact commit",
      text: "A track beside the levels. It leads from an HTTP request down to the write-ahead log.",
    },
  ];

  return (
    <>
      <JsonLd
        data={{
          "@type": "WebSite",
          name: siteName,
          url: siteUrl,
          description: siteDescription,
          inLanguage: "en",
        }}
      />
      <header className={styles.hero}>
        <LabelRow
          label="Learn a database from the inside"
          note={ready.length === 0 ? "No lesson is written yet" : `${plural(ready.length, "lesson")} to read`}
        />
        <h1 className={styles.wordmark}>
          arcadedb lab
          <span className={styles.drop}>
            <Stop />
          </span>
        </h1>
        <div className={styles.opening}>
          <p className={styles.promise}>
            <Pair light="See how it works">Learn the database</Pair>
          </p>
          <div className={styles.lead}>
            <Intro>
              From the first query to the storage engine and the source code. Every claim shows its evidence.
            </Intro>
            <div className={styles.actions}>
              <PrimaryLink href="/learn">Browse the levels</PrimaryLink>
              <a href="#idea" aria-label="Go to the first section">
                <CircleArrow name="arrow-down" />
              </a>
            </div>
          </div>
        </div>
      </header>

      {first ? (
        <ContinuePanel start={{ href: hrefOf(first), number: first.number, title: plain(first.title) }} />
      ) : null}

      <Section
        id="idea"
        label="01 / The idea"
        note="Mechanisms before settings"
        title="Know why it works"
        light="Then use it well"
        aside={
          <Intro>
            A lesson starts with a question, follows the data through the engine and ends with a check. Where
            a drawing simplifies, it says so.
          </Intro>
        }
      >
        <Facts
          items={[
            {
              label: "Lessons",
              value: String(order.length),
              note:
                waiting > 0
                  ? `${ready.length} written, ${waiting} awaiting a second check`
                  : ready.length === order.length
                    ? "All written and checked twice"
                    : `${ready.length} written`,
            },
            {
              label: "Modules",
              value: String(modules.length),
              note: `In ${levels} levels and a source track`,
            },
            { label: "Labs", value: String(labs.length), note: openLabs },
            { label: "Examples", value: String(tested), note: "Each ran on a real server" },
          ]}
        />
      </Section>

      <Section
        id="start"
        tone="soft"
        label="02 / Where to begin"
        note="Three ways in"
        title="Choose your way in"
        light="You can change it later"
      >
        <ul className={styles.doors}>
          {doors.map((door) => (
            <li key={door.href}>
              <Link href={door.href} data-tone={door.tone}>
                <Label as="span">{door.label}</Label>
                <span className={styles.doorArt}>
                  <Art name={door.art} size={150} />
                </span>
                <h3>
                  <Pair light={door.light}>{door.title}</Pair>
                </h3>
                <span className={styles.doorFoot}>
                  <span>{door.text}</span>
                  <CircleArrow />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="levels"
        label="03 / The levels"
        note="From first record to source code"
        title="Start at the top"
        light="Go down as far as you like"
        aside={<TextLink href="/learn">See every lesson</TextLink>}
      >
        <Rows label="Levels">
          {curriculum.map((level) => (
            <Row
              key={level.id}
              href={levelHref(level.id)}
              number={twoDigits(level.number)}
              title={level.title}
              light={level.tagline}
              aside={<span>{plural(level.lessons.length, "lesson")}</span>}
            />
          ))}
        </Rows>
      </Section>

      <Section
        id="labs"
        tone="night"
        label="04 / The labs"
        note={openLabs}
        title="Predict it"
        light="Then see it"
        aside={<TextLink href="/labs">All {labs.length} labs</TextLink>}
      >
        <LabTiles labs={labs.slice(0, 6)} />
      </Section>

      <ArchitectureBlock label="05 / The architecture" />

      <Section
        id="paths"
        tone="soft"
        label="06 / The paths"
        note="The same lessons, filtered"
        title="Come with a job"
        light="Leave with an answer"
      >
        <PathCards />
      </Section>

      <Section
        id="evidence"
        label="07 / The evidence"
        note="Words, never color alone"
        title="Every claim shows its proof"
        light="Or says that it has none"
      >
        <div className={styles.evidence} data-tone="lilac">
          <div className={styles.evidenceText}>
            <p>
              A label says where a statement comes from.{" "}
              {runs.size === 0
                ? "Nothing has been run yet, so nothing in the lab is “Tested” today."
                : `${plural(tested, "example")} ran on real servers. Only they carry the label “Tested”.`}
            </p>
            <TextLink href="/reference/evidence">How the labels work</TextLink>
          </div>
          <div className={styles.card} data-tone="paper">
            <Meta>Five labels</Meta>
            <ul>
              {evidenceNames.map((level) => (
                <li key={level}>
                  <EvidenceLabel level={level} />
                  <span>{evidenceLabels[level].short}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Link href="/learn" className={styles.closing} data-tone="night">
        <Rings className={styles.closingRings} />
        <span className={styles.closingInner}>
          <Label as="span">Your turn</Label>
          <span className={styles.closingTitle}>
            <span>Which part</span>
            <span>
              <i>will you open</i>
            </span>
            <span>
              first<b>?</b>
            </span>
          </span>
        </span>
        <CircleArrow name="arrow-right" large />
        <span className="visually-hidden">Browse the levels</span>
      </Link>
    </>
  );
}
