import { isReadable, type LessonPlace } from "@/lib/content";
import { PlannedLesson } from "./PlannedLesson";
import { WrittenLesson } from "./WrittenLesson";

export function LessonView({ place }: { place: LessonPlace }) {
  return isReadable(place.lesson) ? (
    <WrittenLesson lesson={place.lesson} place={place} />
  ) : (
    <PlannedLesson place={place} />
  );
}
