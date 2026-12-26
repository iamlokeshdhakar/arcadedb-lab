import { TextLink } from "@/components/ui/Actions";
import { Banner } from "@/components/ui/Banner";
import { Hero, Section } from "@/components/ui/Section";
import { LabTiles } from "@/features/labs/LabTiles";
import { library } from "@/lib/content";
import { plural, twoDigits } from "@/lib/text";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Interactive ArcadeDB labs",
  description:
    "Predict what ArcadeDB will do, take the step and compare. Labs on queries, graphs, indexes, storage, transactions, performance and clusters.",
  path: "/labs",
});

/** What the labs of a group have in common. The number is the one in the file of a lab. */
const groups: Record<number, { label: string; title: string; light: string }> = {
  3: { label: "Queries and data", title: "Ask the database", light: "Read its answer" },
  4: { label: "Inside the engine", title: "Look inside", light: "Watch the parts move" },
  5: { label: "Speed and clusters", title: "Put it under load", light: "See what gives first" },
};

export default function LabsPage() {
  const { labs } = library();
  const open = labs.filter((lab) => lab.status === "available").length;
  const numbers = [...new Set(labs.map((lab) => lab.phase))].sort((one, two) => one - two);
  const first = labs[0];
  return (
    <>
      <Hero
        label="The labs"
        note={open === labs.length ? `${open} open` : `${open} open, ${labs.length - open} planned`}
        title="Predict it"
        light="Then see it"
        lead="Each lab gives you a small story in steps. Guess what the database will do, take the step, and compare."
      >
        {first ? (
          <Banner link={<TextLink href={`/labs/${first.id}`}>Open the {first.title}</TextLink>}>
            <strong>Nothing to install.</strong> Every lab opens in your browser. The answers were recorded on
            a real ArcadeDB, and the cluster lab is a simulation.
          </Banner>
        ) : null}
      </Hero>
      {numbers.map((number, index) => {
        const group = groups[number] ?? { label: "More labs", title: "More to try", light: "Step by step" };
        const found = labs.filter((lab) => lab.phase === number);
        return (
          <Section
            key={number}
            id={`labs-${index + 1}`}
            {...(index % 2 === 0 && { tone: "night" as const })}
            label={`${twoDigits(index + 1)} / ${group.label}`}
            note={plural(found.length, "lab")}
            title={group.title}
            light={group.light}
          >
            <LabTiles labs={found} onLight={index % 2 === 1} />
          </Section>
        );
      })}
    </>
  );
}
