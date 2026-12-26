import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TextLink } from "@/components/ui/Actions";
import { Art } from "@/components/ui/Art";
import { ModePill, Pill, PillRow } from "@/components/ui/Pill";
import { Details, Hero, Section } from "@/components/ui/Section";
import { UpNext } from "@/components/ui/UpNext";
import { LessonRows } from "@/features/curriculum/LessonRows";
import { artOf, tintAt } from "@/features/curriculum/look";
import { isOpen, LabPage } from "@/features/labs/LabPage";
import { library } from "@/lib/content";
import { plural } from "@/lib/text";
import { pageMetadata } from "@/lib/site";

type Props = PageProps<"/labs/[lab]">;

export const dynamicParams = false;

export function generateStaticParams() {
  return library().labs.map((lab) => ({ lab: lab.id }));
}

const find = async (params: Props["params"]) => {
  const { lab: id } = await params;
  return library().labs.find((lab) => lab.id === id);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lab = await find(params);
  return lab ? pageMetadata({ title: lab.title, description: lab.learn, path: `/labs/${lab.id}` }) : {};
}

export default async function LabRoute({ params }: Props) {
  const lab = await find(params);
  if (!lab) notFound();
  if (isOpen(lab)) return <LabPage lab={lab} />;
  const { order, lessons, labs } = library();
  const users = order.filter((node) => lessons.get(node.id)?.labs.some((entry) => entry.lab === lab.id));
  const position = labs.indexOf(lab);
  const next = labs[(position + 1) % labs.length];

  return (
    <>
      <Hero
        tone={tintAt(position)}
        label={`Lab ${lab.letter}`}
        note="Planned"
        title={lab.title}
        light={lab.tagline}
        lead="There is nothing to run here yet. This is what the lab is meant to teach."
        art={<Art name={artOf(lab.id)} size={200} />}
      >
        <PillRow>
          <Pill icon="planned" open>
            Planned
          </Pill>
          <ModePill mode={lab.mode} planned />
        </PillRow>
      </Hero>
      <Section id="plan" label="01 / The plan" title="What it will show" light="And what it will not">
        <Details
          items={[
            { term: "You will learn", content: `${lab.learn}.` },
            ...(lab.modeNote ? [{ term: "Real or drawn", content: lab.modeNote }] : []),
            { term: "Limits", content: lab.limits },
          ]}
        />
      </Section>
      <Section
        id="lessons"
        tone="soft"
        label="02 / The lessons"
        note={plural(users.length, "lesson")}
        title="Where you will meet it"
        light="Read first, then try"
        aside={<TextLink href="/labs">All labs</TextLink>}
      >
        <LessonRows nodes={users} label="Lessons that use this lab" />
      </Section>
      {next && next !== lab ? (
        <UpNext href={`/labs/${next.id}`} label="Next lab" title={next.title} light={next.tagline} />
      ) : null}
    </>
  );
}
