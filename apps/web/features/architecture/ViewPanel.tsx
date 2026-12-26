import { Icon } from "@/components/ui/Icon";
import { Label, Meta } from "@/components/ui/Text";
import styles from "./Panel.module.css";
import { Sign, toneOf } from "./Sign";
import { partsOf } from "./state";
import type { ArchitectureData, ViewData } from "./types";

/** What the panel shows while nothing is open: the question of the view, and the signs on the map. */
export function ViewPanel({
  data,
  view,
  onFlow,
}: {
  data: ArchitectureData;
  view: ViewData;
  onFlow: ((id: string) => void) | null;
}) {
  const inView = new Set(partsOf(view));
  const groups = new Set(data.parts.filter((part) => inView.has(part.id)).map((part) => part.group));
  const flows = data.flows.filter((flow) => flow.view === view.id);
  return (
    <>
      <Meta>{view.name}</Meta>
      <h3 className={styles.title}>{view.question}</h3>
      <p className={styles.lead}>{view.text}</p>
      <p className={styles.hint}>Press a part of the map to see what it does.</p>
      {onFlow && flows.length > 0 ? (
        <div className={styles.block}>
          <Label as="h3">Follow it here</Label>
          <ul className={styles.choices}>
            {flows.map((flow) => (
              <li key={flow.id}>
                <button type="button" onClick={() => onFlow(flow.id)}>
                  <span>{flow.question}</span>
                  <Icon name="arrow-right" size={14} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className={styles.block}>
        <Label as="h3">Colors and signs</Label>
        <ul className={styles.signs}>
          {data.groups
            .filter((group) => groups.has(group.id))
            .map((group) => (
              <li key={group.id}>
                <span className={styles.sign} data-tone={toneOf(group.id)}>
                  <Sign group={group.id} />
                </span>
                <span>
                  <strong>{group.name}.</strong> {group.short}
                </span>
              </li>
            ))}
        </ul>
        <p className={styles.small}>
          Press a part to read what it works with. In a wide window, arrows show the same.
        </p>
      </div>
    </>
  );
}
