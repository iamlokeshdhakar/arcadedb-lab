import type { ReactNode } from "react";
import { library } from "@/lib/content";
import { sourceUrl } from "@lab/content-schema";
import styles from "./Evidence.module.css";

/** Leads to a place in the code of ArcadeDB, with its file and line. The id is that of a source. */
export function SourceLink({ id, children }: { id: string; children: ReactNode }) {
  const source = library().sources.get(id);
  if (!source) throw new Error(`Unknown source "${id}"`);
  const file = "path" in source ? source.path.split("/").at(-1) : undefined;
  const line = "lines" in source ? source.lines?.split("-")[0] : undefined;
  return (
    <>
      <a href={sourceUrl(source)}>{children}</a>{" "}
      {file ? (
        <span className={styles.place}>
          {file}
          {line ? `, line ${line}` : ""}
        </span>
      ) : null}
    </>
  );
}
