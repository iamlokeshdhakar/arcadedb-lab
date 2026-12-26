import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonView } from "@/features/lesson/LessonView";
import { JsonLd } from "@/features/seo/JsonLd";
import { lessonData, lessonMetadata } from "@/features/seo/lesson";
import { findLesson, library } from "@/lib/content";

type Props = PageProps<"/learn/[level]/[lesson]">;

export const dynamicParams = false;

export function generateStaticParams() {
  return library()
    .curriculum.filter((level) => level.kind === "level")
    .flatMap((level) => level.lessons.map((lesson) => ({ level: level.id, lesson: lesson.id })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { level, lesson } = await params;
  const place = findLesson(level, lesson);
  return place ? lessonMetadata(place) : {};
}

export default async function LessonPage({ params }: Props) {
  const { level, lesson } = await params;
  const place = findLesson(level, lesson);
  if (!place) notFound();
  return (
    <>
      <JsonLd data={lessonData(place)} />
      <LessonView place={place} />
    </>
  );
}
