import Link from "next/link";
import styles from "./Logo.module.css";
import { Stop } from "./Text";

export function Logo({ large = false }: { large?: boolean }) {
  return (
    <Link href="/" className={large ? `${styles.logo} ${styles.large}` : styles.logo}>
      <span className="visually-hidden">ArcadeDB Lab, home</span>
      <span aria-hidden="true">
        arcadedb lab
        <Stop />
      </span>
    </Link>
  );
}
