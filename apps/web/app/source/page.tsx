import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TextLink } from "@/components/ui/Actions";
import { LevelView } from "@/features/curriculum/LevelView";
import { library } from "@/lib/content";
import { sourceTrack } from "@/lib/links";
import styles from "./source.module.css";

export const metadata: Metadata = { title: "Source" };

export default function SourcePage() {
  const { curriculum, version } = library();
  const track = curriculum.find((level) => level.id === sourceTrack);
  if (!track) notFound();
  return (
    <LevelView level={track}>
      <div className={styles.pin} data-tone="lilac">
        <p>
          Code links open ArcadeDB {version.id}, at commit <code>{version.sourceCommit.slice(0, 8)}</code>.
        </p>
        <TextLink href={`https://github.com/ArcadeData/arcadedb/tree/${version.sourceCommit}`}>
          Open that commit on GitHub
        </TextLink>
      </div>
    </LevelView>
  );
}
