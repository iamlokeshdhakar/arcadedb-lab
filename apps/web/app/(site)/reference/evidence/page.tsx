import { TextLink } from "@/components/ui/Actions";
import { ModePill } from "@/components/ui/Pill";
import { Facts, Hero, Section } from "@/components/ui/Section";
import { EvidenceLegend } from "@/features/evidence/EvidenceLegend";
import { evidenceNames } from "@/features/evidence/labels";
import { library } from "@/lib/content";
import styles from "./evidence.module.css";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Evidence labels",
  description:
    "What Documented, Source verified and Tested mean on this site, and how each lesson was checked against the ArcadeDB docs and code.",
  path: "/reference/evidence",
});

export default function EvidencePage() {
  const { runs, version } = library();
  return (
    <>
      <Hero
        tone="mustard"
        label="The evidence"
        note={`Checked on ArcadeDB ${version.id}`}
        title="Read the label"
        light="See what backs it"
        lead="A label says where a statement comes from. It does not say that nothing can be wrong."
      >
        <Facts
          items={[
            { label: "Labels", value: String(evidenceNames.length), note: "each with a word and an icon" },
            {
              label: "Release",
              value: version.id,
              note: "the build that every run and every code link uses",
            },
            {
              label: "Recorded runs",
              value: String(runs.size),
              note: runs.size === 0 ? "so nothing is “Tested” yet" : "each with its output",
            },
          ]}
        />
      </Hero>
      <Section id="labels" label="01 / Labels" title="Five labels" light="Each says what it rests on">
        <EvidenceLegend />
      </Section>
      <Section
        id="rules"
        tone="night"
        label="02 / Rules"
        title="What a label promises"
        light="And what it does not"
      >
        <ul className={styles.rules}>
          <li>“Documented” and “Source verified” can disagree. The lesson then shows both sides.</li>
          <li>
            “Tested” comes from a recorded run and cannot be written by hand. If the example changes, it goes
            away.
          </li>
          <li>Without evidence, a statement says “Unverified”.</li>
          {runs.size === 0 ? (
            <li>No example has been run yet, so no statement in the lab is “Tested” today.</li>
          ) : null}
        </ul>
      </Section>
      <Section
        id="modes"
        tone="soft"
        label="03 / Labs"
        title="Real or simulated"
        light="A lab never leaves it open"
        aside={<TextLink href="/labs">See the labs</TextLink>}
      >
        <dl className={styles.modes}>
          <div>
            <dt>
              <ModePill mode="real" />
            </dt>
            <dd>The answers come from a real ArcadeDB.</dd>
          </div>
          <div>
            <dt>
              <ModePill mode="hybrid" />
            </dt>
            <dd>Some panels are real and some are drawings. Each panel says which it is.</dd>
          </div>
          <div>
            <dt>
              <ModePill mode="simulation" />
            </dt>
            <dd>A model with written rules. No database runs behind it.</dd>
          </div>
        </dl>
      </Section>
      <Section id="checks" label="04 / Checks" title="How we check" light="Sources first">
        <ul className={styles.rules}>
          <li>
            Each lesson was compared with the official ArcadeDB docs and the source code of {version.id}.
          </li>
          <li>A second check started again from those sources, not from the notes of the first.</li>
          <li>Every lesson ends with its sources, so you can open them and compare.</li>
          <li>
            The lessons were written and checked with the help of AI. Unless a lesson names a reviewer, no
            person has reviewed it yet.
          </li>
        </ul>
      </Section>
    </>
  );
}
