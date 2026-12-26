import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonView } from "@/features/lesson/LessonView";
import { JsonLd } from "@/features/seo/JsonLd";
import { lessonData, lessonMetadata } from "@/features/seo/lesson";
import { findLesson, library } from "@/lib/content";
import { sourceTrack } from "@/lib/links";

type Props = PageProps<"/source/[lesson]">;

export const dynamicParams = false;

export function generateStaticParams() {
  return library()
    .curriculum.filter((level) => level.id === sourceTrack)
    .flatMap((level) => level.lessons.map((lesson) => ({ lesson: lesson.id })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lesson } = await params;
  const place = findLesson(sourceTrack, lesson);
  return place ? lessonMetadata(place) : {};
}

export default async function SourceLessonPage({ params }: Props) {
  const { lesson } = await params;
  const place = findLesson(sourceTrack, lesson);
  if (!place) notFound();
  return (
    <>
      <JsonLd data={lessonData(place)} />
      <LessonView place={place} />
    </>
  );
}
