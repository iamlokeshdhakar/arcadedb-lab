import type { IconName } from "@/components/ui/Icon";
import type { Tone } from "@/components/ui/tone";
import type { EvidenceLevel } from "@lab/content-schema";

interface EvidenceWords {
  word: string;
  icon: IconName;
  /** Three or four words, where the full meaning has no room. */
  short: string;
  meaning: string;
  tone?: Tone;
}

/** The order in which the lab explains them. */
export const evidenceNames: EvidenceLevel[] = [
  "documented",
  "source-verified",
  "tested",
  "simulation",
  "unverified",
];

export const evidenceLabels: Record<EvidenceLevel, EvidenceWords> = {
  documented: {
    word: "Documented",
    short: "The official docs say it",
    icon: "document",
    meaning: "The official docs or release notes say it, at a fixed state that the lesson links to.",
  },
  "source-verified": {
    word: "Source verified",
    short: "Read at the exact commit",
    icon: "code",
    meaning: "The code was read at the exact commit that the lesson links to.",
  },
  tested: {
    word: "Tested",
    short: "A recorded run passed",
    tone: "leaf",
    icon: "run",
    meaning: "A recorded run of the same text passed on a real ArcadeDB.",
  },
  simulation: {
    word: "Simulation",
    short: "A model, not a database",
    tone: "mustard",
    icon: "model",
    meaning: "The content simplifies the behavior to explain it. It is not a real execution.",
  },
  unverified: {
    word: "Unverified",
    short: "No proof yet",
    tone: "coral",
    icon: "unknown",
    meaning: "No adequate evidence exists yet.",
  },
};
