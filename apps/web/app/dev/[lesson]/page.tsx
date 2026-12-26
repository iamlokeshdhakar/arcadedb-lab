import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WrittenLesson } from "@/features/lesson/WrittenLesson";
import { library, showDevContent } from "@/lib/content";

type Props = PageProps<"/dev/[lesson]">;

/** Template fixtures. A production build has none, so every address here is "not found". */
export const dynamicParams = false;

const fixtures = () => [...library().lessons.values()].filter((lesson) => lesson.dev);

export function generateStaticParams() {
  return fixtures().map((lesson) => ({ lesson: lesson.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lesson: id } = await params;
  return { title: library().lessons.get(id)?.title ?? "Not found", robots: { index: false } };
}

export default async function FixturePage({ params }: Props) {
  const { lesson: id } = await params;
  const lesson = fixtures().find((candidate) => candidate.id === id);
  if (!showDevContent || !lesson) notFound();
  return <WrittenLesson lesson={lesson} />;
}
