import type { EvidenceLevel } from "@lab/content-schema";

/** What the map needs in the browser. data.ts writes it from content/architecture. */

export interface Proof {
  levels: EvidenceLevel[];
  /** True when at least one sentence behind it is a simplification of ours. */
  simplified: boolean;
  /** Places in the list of sources. */
  links: number[];
  /** Titles of recorded runs. */
  runs: string[];
}

export interface Statement {
  text: string;
  proof: Proof;
}

export interface Address {
  href: string;
  number: string;
  title: string;
}

export interface GroupData {
  id: string;
  name: string;
  short: string;
}

export interface PartData {
  id: string;
  group: string;
  name: string;
  label: string;
  short: string;
  what: Statement[];
  why: Statement;
  how: Statement[];
  /** The parts it works with, each with a sentence that names both. */
  works: { part: string; text: string }[];
  worksProof: Proof;
  lessons: Address[];
  labs: Address[];
}

export interface ViewData {
  id: string;
  name: string;
  question: string;
  text: string;
  bands: { label: string; rows: (string | null)[][] }[];
  lines: string[];
}

export interface FlowData {
  id: string;
  view: string;
  name: string;
  question: string;
  steps: { title: string; text: string; parts: string[]; lines: string[]; proof: Proof }[];
  lessons: Address[];
}

export interface ArchitectureData {
  groups: GroupData[];
  parts: PartData[];
  views: ViewData[];
  flows: FlowData[];
  scale: { title: string; steps: { part: string; name: string }[] };
  limits: string[];
  /** Every source once. Hundreds of sentences share them. */
  sources: { title: string; href: string }[];
}
