import Link from "next/link";
import type { ReactNode } from "react";
import type { Lab } from "@lab/content-schema";
import { Stop } from "@/components/ui/Text";
import { UpNext } from "@/components/ui/UpNext";
import { tintAt } from "@/features/curriculum/look";
import { hrefOf, isReadable, library } from "@/lib/content";
import type { LabProps } from "./frame/useWorkbench";
import { ClusterLab } from "./cluster/ClusterLab";
import { GraphLab } from "./graph/GraphLab";
import { IndexLab } from "./indexes/IndexLab";
import styles from "./Labs.module.css";
import { PerformanceLab } from "./performance/PerformanceLab";
import { Playground } from "./playground/Playground";
import { QueryLab } from "./query/QueryLab";
import { comparedOf, recordingsOf, scenariosOf } from "./server/scenarios";
import { StorageLab } from "./storage/StorageLab";
import { TransactionLab } from "./transactions/TransactionLab";

const labs: Record<string, (props: LabProps) => ReactNode> = {
  "arcadedb-playground": Playground,
  "graph-visualizer": GraphLab,
  "query-playground": QueryLab,
  "index-visualizer": IndexLab,
  "storage-explorer": StorageLab,
  "transaction-simulator": TransactionLab,
  "performance-playground": PerformanceLab,
  "cluster-simulator": ClusterLab,
};

export const isOpen = (lab: Lab) => lab.status === "available" && lab.id in labs;

const real = {
  real: "Every answer comes from a real ArcadeDB",
  hybrid: "Every answer is real. A drawing beside it follows rules",
  simulation: "Nothing here is a real database",
};

/** A lab that can be used. The lab starts right under a short title. */
export function LabPage({ lab, first }: { lab: Lab; first?: string }) {
  const { labs: all, version, order, lessons } = library();
  const Work = labs[lab.id];
  if (!Work) return null;
  const position = all.indexOf(lab);
  const next = all[(position + 1) % all.length];
  const scenarios = scenariosOf(lab.id);
  const links = Object.fromEntries(
    scenarios.map((scenario) => [
      scenario.id,
      order.flatMap((node) => {
        const lesson = lessons.get(node.id);
        return scenario.lessons.includes(node.id) && lesson && isReadable(lesson)
          ? [{ title: lesson.title.replaceAll("`", ""), href: hrefOf(node) }]
          : [];
      }),
    ]),
  );
  return (
    <>
      <header className={styles.hero} data-tone={tintAt(position)}>
        <div>
          <p>
            <Link href="/labs">All labs</Link>, lab {lab.letter}
          </p>
          <h1>
            {lab.title}
            <Stop />
            {lab.tagline ? <span>{lab.tagline}.</span> : null}
          </h1>
        </div>
        <details className={styles.real}>
          <summary>{real[lab.mode]}. What are its limits?</summary>
          <p>{lab.limits}</p>
          {lab.mode === "simulation" ? null : (
            <p>
              The answers were recorded on a real ArcadeDB in a small container, with no network, 768 MB of
              memory, 192 MB for data and 10 seconds for each statement.
            </p>
          )}
        </details>
      </header>
      <section aria-label="The lab" data-tone="paper">
        <Work
          lab={lab.id}
          scenarios={scenarios}
          lessons={links}
          version={version.id}
          {...(first && { first })}
          // Vercel has no live database, so its pages hold the recorded answers from the start.
          {...(process.env.VERCEL && lab.mode !== "simulation" && { recordings: recordingsOf(lab.id) })}
          {...(lab.mode === "simulation" && {
            compared: comparedOf(lab.id),
            commits: { code: version.sourceCommit, docs: version.docsCommit },
          })}
        />
      </section>
      {next && next !== lab ? (
        <UpNext href={`/labs/${next.id}`} label="Next lab" title={next.title} light={next.tagline} />
      ) : null}
    </>
  );
}
