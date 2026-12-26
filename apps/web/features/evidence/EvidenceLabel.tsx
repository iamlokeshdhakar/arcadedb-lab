import { Pill } from "@/components/ui/Pill";
import type { EvidenceLevel } from "@lab/content-schema";
import { evidenceLabels } from "./labels";

/** An icon and a word. The two labels that point to a source stay neutral: neither is "better". */
export function EvidenceLabel({ level, count }: { level: EvidenceLevel; count?: number }) {
  const { word, icon, tone } = evidenceLabels[level];
  return (
    <Pill icon={icon} tone={tone}>
      {word}
      {count === undefined ? null : ` ${count}`}
    </Pill>
  );
}
