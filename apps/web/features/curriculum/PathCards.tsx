import Link from "next/link";
import { CircleArrow } from "@/components/ui/Actions";
import { Art } from "@/components/ui/Art";
import { Label } from "@/components/ui/Text";
import { library } from "@/lib/content";
import { plural, twoDigits } from "@/lib/text";
import styles from "./Curriculum.module.css";
import { artOf, tintAt } from "./look";

/** Each path as a poster in a color of its own. */
export function PathCards() {
  return (
    <ul className={styles.posters}>
      {library().resolvedPaths.map((path, index) => (
        <li key={path.id}>
          <Link href={`/learn/paths/${path.id}`}>
            <span className={styles.poster} data-tone={tintAt(index)}>
              <Art name={artOf(path.id)} size={150} />
              <CircleArrow />
            </span>
            <Label as="span">
              {twoDigits(index + 1)} / {path.audience}
            </Label>
            <span className={styles.posterTitle}>{path.title}.</span>
            <span className={styles.posterText}>
              {path.summary} {plural(path.lessons.length, "lesson")}.
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
