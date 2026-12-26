import { TextLink } from "@/components/ui/Actions";
import { Hero, Section } from "@/components/ui/Section";
import { UpNext } from "@/components/ui/UpNext";
import { architecture } from "@/features/architecture/data";
import { Explorer } from "@/features/architecture/Explorer";
import { FlowsAsText, PartsAsText } from "@/features/architecture/TextVersion";
import { hrefOf, library } from "@/lib/content";
import { plain } from "@/lib/text";
import styles from "./architecture.module.css";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "ArcadeDB architecture",
  description: "A map of ArcadeDB: every part, what it does, and how the parts work together.",
  path: "/architecture",
});

export default function ArchitecturePage() {
  const data = architecture();
  const next = library().nodes.get("the-big-picture-server-engine-and-files");
  return (
    <>
      <Hero
        compact
        label="The architecture"
        note={`${data.parts.length} parts, ${data.views.length} views`}
        title="How ArcadeDB is built"
        light="From the request to the disk"
        lead="Your program asks, the server lets it in, the engine finds the answer, and files keep the data. Each box on the map is one part of that."
      />
      <section className={styles.map} aria-labelledby="map">
        <h2 id="map" className="visually-hidden">
          The map
        </h2>
        <Explorer data={data} />
      </section>

      <Section
        id="flows"
        tone="soft"
        label="01 / Step by step"
        note={`${data.flows.length} questions`}
        title="Follow the data"
        light="In plain text"
      >
        <FlowsAsText data={data} />
      </Section>

      <Section
        id="parts"
        label="02 / Every part"
        note="The same as on the map"
        title="Look a part up"
        light="What it is, and why it is there"
      >
        <PartsAsText data={data} />
      </Section>

      <Section
        id="limits"
        tone="soft"
        label="03 / How far to trust it"
        title="What the map leaves out"
        aside={<TextLink href="/reference/evidence">How the labels work</TextLink>}
      >
        <ul className={styles.limits}>
          {data.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
          <li>
            “Simplified” marks a sentence of ours that explains an idea and leaves out details. All other
            sentences link to the docs, the code or a recorded run.
          </li>
        </ul>
      </Section>

      {next ? (
        <UpNext href={hrefOf(next)} label={`Read on in lesson ${next.number}`} title={plain(next.title)} />
      ) : null}
    </>
  );
}
