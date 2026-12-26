import Link from "next/link";
import { TextLink } from "@/components/ui/Actions";
import { Section } from "@/components/ui/Section";
import { architecture } from "./data";
import styles from "./Home.module.css";
import { MapDrawing } from "./MapDrawing";
import { queryOf } from "./state";

/** The way from the home page to the map. */
export function ArchitectureBlock({ label }: { label: string }) {
  const data = architecture();
  return (
    <Section
      id="architecture"
      label={label}
      note={`${data.parts.length} parts on one map`}
      title="See the whole machine"
      light="Then open one part"
      aside={<TextLink href="/architecture">Open the map</TextLink>}
    >
      <div className={styles.block}>
        <div className={styles.picture} data-tone="peach">
          <MapDrawing data={data} />
        </div>
        <ul className={styles.questions}>
          {data.views.map((view) => (
            <li key={view.id}>
              <Link href={`/architecture${queryOf(data, { view: view.id })}`}>
                <span className={styles.name}>{view.name}</span>
                <span>{view.question}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
