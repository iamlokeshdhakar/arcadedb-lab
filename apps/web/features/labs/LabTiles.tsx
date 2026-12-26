import Link from "next/link";
import { Art } from "@/components/ui/Art";
import { Icon } from "@/components/ui/Icon";
import { modeText } from "@/components/ui/Pill";
import { Meta } from "@/components/ui/Text";
import { artOf } from "@/features/curriculum/look";
import { plural } from "@/lib/text";
import type { Lab } from "@lab/content-schema";
import styles from "./Labs.module.css";
import { scenariosOf } from "./server/scenarios";

interface LabTilesProps {
  labs: Lab[];
  /** On a light section the tiles take the darker violet black. */
  onLight?: boolean;
}

/** Dark tiles. A lab that is not open yet says so. */
export function LabTiles({ labs, onLight = false }: LabTilesProps) {
  return (
    <ul className={styles.tiles}>
      {labs.map((lab) => (
        <li key={lab.id}>
          <Link href={`/labs/${lab.id}`} className={styles.tile} data-tone={onLight ? "aubergine" : "night"}>
            <span className={styles.head}>
              {lab.letter}
              <Icon name="arrow-up-right" />
            </span>
            <span className={styles.art}>
              <Art name={artOf(lab.id)} />
            </span>
            <h3>{lab.title}.</h3>
            <p>{lab.teaches}.</p>
            <Meta>
              {lab.status === "planned"
                ? "Planned / "
                : `${plural(scenariosOf(lab.id).length, "scenario")} / `}
              {modeText(lab.mode)}
            </Meta>
          </Link>
        </li>
      ))}
    </ul>
  );
}
