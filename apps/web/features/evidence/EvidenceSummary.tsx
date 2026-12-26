import { Pill, PillRow } from "@/components/ui/Pill";
import { claimLevels, evidenceOrder, isVerified, type Claim } from "@lab/content-schema";
import { EvidenceLabel } from "./EvidenceLabel";

/** How many claims of a lesson carry each label. */
export function EvidenceSummary({ claims }: { claims: Claim[] }) {
  const levels = claims.map((claim) => claimLevels(claim));
  return (
    <PillRow>
      {isVerified(claims) ? null : (
        <Pill icon="unknown" open>
          Not fully verified
        </Pill>
      )}
      {evidenceOrder.map((level) => {
        const count = levels.filter((entry) => entry.includes(level)).length;
        return count > 0 ? <EvidenceLabel key={level} level={level} count={count} /> : null;
      })}
    </PillRow>
  );
}
