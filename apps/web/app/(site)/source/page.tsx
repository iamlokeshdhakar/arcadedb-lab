import { notFound } from "next/navigation";
import { TextLink } from "@/components/ui/Actions";
import { LevelView } from "@/features/curriculum/LevelView";
import { library } from "@/lib/content";
import { sourceTrack } from "@/lib/links";
import styles from "./source.module.css";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "ArcadeDB source code, explained",
  description:
    "A guided way through the source code of ArcadeDB: how a database opens, how pages are kept and what happens in a commit.",
  path: "/source",
});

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
