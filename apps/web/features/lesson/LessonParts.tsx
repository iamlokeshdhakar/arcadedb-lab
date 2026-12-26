import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Label, RichText } from "@/components/ui/Text";
import { LessonMark } from "@/features/progress/ProgressMarks";
import { hrefOf, library, type LessonPlace } from "@/lib/content";
import { plain, plural } from "@/lib/text";
import styles from "./Lesson.module.css";

/** The other lessons of the level, on demand. */
export function LevelDisclosure({ place }: { place: LessonPlace }) {
  const { level, node } = place;
  return (
    <details className={styles.disclosure}>
      <summary>
        <span>
          {level.kind === "track" ? "The track" : `Level ${level.number}`}: all{" "}
          {plural(level.lessons.length, "lesson")}
        </span>
        <Icon name="chevron" size={20} />
      </summary>
      <nav aria-label="Lessons of this level">
        <ol>
          {level.lessons.map((lesson) => (
            <li key={lesson.id}>
              <Link href={hrefOf(lesson)} aria-current={lesson.id === node.id ? "page" : undefined}>
                <span>{lesson.number}</span> {plain(lesson.title)}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}

export function LessonLinks({ ids, none }: { ids: string[]; none: string }) {
  const { nodes, lessons } = library();
  const found = ids.flatMap((id) => nodes.get(id) ?? []);
  if (found.length === 0) return <>{none}</>;
  return (
    <ul className={styles.links}>
      {found.map((node) => (
        <li key={node.id}>
          <Link href={hrefOf(node)}>
            {node.number} {plain(node.title)}
          </Link>
          <LessonMark id={node.id} revision={lessons.get(node.id)?.revision ?? 1} />
        </li>
      ))}
    </ul>
  );
}

export function Outcomes({ outcomes }: { outcomes: string[] }) {
  return (
    <div className={styles.outcomes}>
      <Label as="h2">You will be able to</Label>
      <ul>
        {outcomes.map((outcome) => (
          <li key={outcome}>
            <Icon name="arrow-up-right" />
            <span>
              <RichText>{`${outcome}.`}</RichText>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GoodToKnow({ items }: { items: { term: string; content: ReactNode }[] }) {
  return (
    <div className={styles.know}>
      <Label as="h2">Good to know</Label>
      <dl>
        {items.map((item) => (
          <div key={item.term}>
            <dt>{item.term}</dt>
            <dd>{item.content}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
