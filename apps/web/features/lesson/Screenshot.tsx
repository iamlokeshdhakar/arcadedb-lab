import Image from "next/image";
import { library } from "@/lib/content";
import styles from "./Lesson.module.css";

const size = { width: 1280, height: 800 };

/**
 * A picture of ArcadeDB Studio. The example harness takes it during the recorded run, so it shows
 * the same database as the example beside it.
 */
export function Screenshot({ name, alt, caption }: { name: string; alt: string; caption: string }) {
  const file = `/studio/${name}-${library().version.id}.png`;
  return (
    <figure className={styles.screenshot}>
      <a href={file}>
        <Image src={file} alt={alt} {...size} unoptimized />
        <span>Open the picture in full size</span>
      </a>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
