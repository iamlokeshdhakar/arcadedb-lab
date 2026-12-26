import type { Metadata } from "next";
import { TextLink } from "@/components/ui/Actions";
import { ModePill } from "@/components/ui/Pill";
import { Facts, Hero, Section } from "@/components/ui/Section";
import { EvidenceLegend } from "@/features/evidence/EvidenceLegend";
import { evidenceNames } from "@/features/evidence/labels";
import { library } from "@/lib/content";
import styles from "./evidence.module.css";

export const metadata: Metadata = { title: "Evidence labels" };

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
        aside={<TextLink href="/reference">Reference</TextLink>}
      >
        <dl className={styles.modes}>
          <div>
            <dt>
              <ModePill mode="real" />
            </dt>
            <dd>Statements run on a real ArcadeDB. The results are its own.</dd>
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
    </>
  );
}
