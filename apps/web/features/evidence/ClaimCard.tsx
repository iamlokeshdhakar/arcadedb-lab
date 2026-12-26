import { RichText } from "@/components/ui/Text";
import { library } from "@/lib/content";
import { formatDate } from "@/lib/text";
import { claimLevels, sourceUrl } from "@lab/content-schema";
import { EvidenceLabel } from "./EvidenceLabel";
import styles from "./Evidence.module.css";

/** One technical statement. Its labels show at once, its proof opens on a click. */
export function ClaimCard({ id }: { id: string }) {
  const { claims, sources, runs, examples } = library();
  const claim = claims.get(id);
  if (!claim) throw new Error(`Unknown claim "${id}"`);
  const checked = claim.evidence.find((entry) => entry.checkedOn)?.checkedOn;
  return (
    <div className={styles.claim} role="group" aria-label="Claim and evidence">
      <p className={styles.statement}>
        <RichText>{claim.statement}</RichText>
      </p>
      <details className={styles.how}>
        <summary>
          <span>How we know{claim.disagreement ? ", and what the docs say" : ""}</span>
          <span className={styles.levels}>
            {claimLevels(claim).map((level) => (
              <EvidenceLabel key={level} level={level} />
            ))}
          </span>
        </summary>
        <div className={styles.proof}>
          {checked ? <span>Checked {formatDate(checked)}</span> : null}
          <ul className={styles.proofLinks}>
            {claim.evidence.flatMap((entry) => {
              const run = entry.run ? runs.get(entry.run) : undefined;
              if (run) {
                return [
                  <li key={run.id}>Recorded run: {examples.get(run.example)?.title ?? run.example}</li>,
                ];
              }
              const source = entry.source ? sources.get(entry.source) : undefined;
              if (!source) return [];
              return [
                <li key={source.id}>
                  <a href={sourceUrl(source)}>{source.title}</a>
                </li>,
              ];
            })}
          </ul>
        </div>
        {claim.disagreement ? (
          <dl className={styles.disagreement}>
            <div>
              <dt>The docs say</dt>
              <dd>
                <RichText>{claim.disagreement.docsSay}</RichText>
              </dd>
            </div>
            <div>
              <dt>{claim.evidence.some((entry) => entry.run) ? "The test shows" : "The code shows"}</dt>
              <dd>
                <RichText>{claim.disagreement.codeShows}</RichText>
              </dd>
            </div>
          </dl>
        ) : null}
      </details>
    </div>
  );
}
