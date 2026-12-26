import type { Metadata } from "next";
import Link from "next/link";
import { Intro, LabelRow, Stop } from "@/components/ui/Text";
import { Countdown } from "@/features/launch/Countdown";
import styles from "@/features/launch/Launch.module.css";
import { library } from "@/lib/content";
import { opensOn } from "@/lib/release";
import { pageMetadata } from "@/lib/site";

const title = `ArcadeDB Lab opens on ${opensOn}`;

export const metadata: Metadata = {
  ...pageMetadata({
    title,
    description: `Learn a database from the inside. Lessons with sources, interactive labs and a map of the ArcadeDB architecture, from ${opensOn}.`,
    path: "/",
  }),
  title: { absolute: title },
};

/** What visitors see at the address of the site until the lab opens. */
export default function LaunchPage() {
  const { order, labs } = library();
  return (
    <main className={styles.page} data-tone="night">
      <LabelRow label="Learn a database from the inside" note={`Opens ${opensOn}`} />
      <div className={styles.middle}>
        <h1 className={styles.wordmark}>
          arcadedb lab
          <Stop />
        </h1>
        <Intro>
          {order.length} lessons, {labs.length} labs and a map of the architecture. We open on {opensOn}.
        </Intro>
        <Countdown />
      </div>
      <footer className={styles.foot}>
        <p>ArcadeDB Lab is an independent learning project and not an official ArcadeDB site.</p>
        <Link href="/privacy">Privacy</Link>
      </footer>
    </main>
  );
}
