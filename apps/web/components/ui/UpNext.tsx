import Link from "next/link";
import { CircleArrow } from "./Actions";
import { Meta, Pair } from "./Text";
import styles from "./UpNext.module.css";

interface UpNextProps {
  href: string;
  label: string;
  title: string;
  light?: string | undefined;
}

/** The dark end of a page. It runs into the footer. */
export function UpNext({ href, label, title, light }: UpNextProps) {
  return (
    <Link href={href} className={styles.next} data-tone="night" rel="next">
      <span>
        <Meta as="span">{label}</Meta>
        <span className={styles.title}>
          <Pair light={light}>{title}</Pair>
        </span>
      </span>
      <CircleArrow name="arrow-right" large />
    </Link>
  );
}
