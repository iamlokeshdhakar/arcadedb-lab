import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Art } from "@/components/ui/Art";
import { Hero, Section } from "@/components/ui/Section";
import { Intro } from "@/components/ui/Text";
import { UpNext } from "@/components/ui/UpNext";
import { LessonRows } from "@/features/curriculum/LessonRows";
import { artOf, tintAt } from "@/features/curriculum/look";
import { library } from "@/lib/content";
import { plural } from "@/lib/text";
import { pageMetadata } from "@/lib/site";

type Props = PageProps<"/learn/paths/[path]">;

export const dynamicParams = false;

export function generateStaticParams() {
  return library().resolvedPaths.map((path) => ({ path: path.id }));
}

const find = async (params: Props["params"]) => {
  const { path: id } = await params;
  return library().resolvedPaths.find((path) => path.id === id);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = await find(params);
  return path
    ? pageMetadata({
        title: `${path.title} path`,
        description: path.summary,
        path: `/learn/paths/${path.id}`,
      })
    : {};
}

export default async function PathPage({ params }: Props) {
  const path = await find(params);
  if (!path) notFound();
  const { curriculum, resolvedPaths } = library();
  const position = resolvedPaths.indexOf(path);
  const next = resolvedPaths[(position + 1) % resolvedPaths.length];
  const parts = curriculum
    .map((level) => ({ level, nodes: path.lessons.filter((lesson) => lesson.levelId === level.id) }))
    .filter((part) => part.nodes.length > 0);

  return (
    <>
      <Hero
        tone={tintAt(position)}
        label={`Path / ${path.audience}`}
        note={plural(path.lessons.length, "lesson")}
        title={path.title}
        light={path.tagline}
        lead={path.summary}
        art={<Art name={artOf(path.id)} size={200} />}
        steps={[plural(parts.length, "level"), plural(path.lessons.length, "lesson")]}
      />
      {path.skipped.length > 0 ? (
        <Section
          id="skipped"
          tone="soft"
          label="Before you start"
          note={plural(path.skipped.length, "lesson")}
          title="What this path skips"
          light="Later lessons build on it"
          aside={<Intro>Read these first if the topic is new to you.</Intro>}
        >
          <LessonRows nodes={path.skipped} label="Skipped prerequisites" />
        </Section>
      ) : null}
      {parts.map(({ level, nodes }) => (
        <Section
          key={level.id}
          id={level.id}
          label={level.kind === "track" ? `Track ${level.number}` : `Level ${level.number}`}
          note={
            nodes.length === level.lessons.length
              ? "The whole level"
              : `${nodes.length} of ${level.lessons.length} lessons`
          }
          title={level.title}
          light={level.tagline}
        >
          <LessonRows nodes={nodes} label={level.title} />
        </Section>
      ))}
      {next && next !== path ? (
        <UpNext
          href={`/learn/paths/${next.id}`}
          label="Another path"
          title={next.title}
          light={next.tagline}
        />
      ) : null}
    </>
  );
}
