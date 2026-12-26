import { Pill } from "@/components/ui/Pill";
import { EvidenceLabel } from "@/features/evidence/EvidenceLabel";
import evidence from "@/features/evidence/Evidence.module.css";
import styles from "./Panel.module.css";
import type { ArchitectureData, Proof } from "./types";

/** The proof of a sentence or of a whole part. It looks and opens as it does in a lesson. */
export function ProofNote({ proof, sources }: { proof: Proof; sources: ArchitectureData["sources"] }) {
  const simplified = proof.simplified ? <Pill icon="model">Simplified</Pill> : null;
  if (proof.links.length + proof.runs.length === 0) return <p className={styles.simplified}>{simplified}</p>;
  return (
    <details className={`${evidence.how} ${styles.proof}`}>
      <summary>
        <span>How we know</span>
        <span className={evidence.levels}>
          {proof.levels.map((level) => (
            <EvidenceLabel key={level} level={level} />
          ))}
          {simplified}
        </span>
      </summary>
      <div className={evidence.proof}>
        <ul className={evidence.proofLinks}>
          {proof.runs.map((title) => (
            <li key={title}>Recorded run: {title}</li>
          ))}
          {proof.links.map((place) => (
            <li key={place}>
              <a href={sources[place]?.href} rel="noreferrer">
                {sources[place]?.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
