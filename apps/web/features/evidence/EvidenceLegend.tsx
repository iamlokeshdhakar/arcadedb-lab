import { EvidenceLabel } from "./EvidenceLabel";
import styles from "./Evidence.module.css";
import { evidenceLabels, evidenceNames } from "./labels";

export function EvidenceLegend() {
  return (
    <dl className={styles.legend}>
      {evidenceNames.map((level) => (
        <div key={level}>
          <dt>
            <EvidenceLabel level={level} />
          </dt>
          <dd>{evidenceLabels[level].meaning}</dd>
        </div>
      ))}
    </dl>
  );
}
