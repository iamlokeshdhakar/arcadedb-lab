import type { Claim, Example, EvidenceLevel, LessonStatus, Run, Source } from "./schemas.ts";

/** A lesson in review is open to readers and says that its second check is missing. */
export function isOnShow(status: LessonStatus): boolean {
  return status === "published" || status === "in-review";
}

export const evidenceOrder: EvidenceLevel[] = [
  "tested",
  "source-verified",
  "documented",
  "simulation",
  "unverified",
];

/** The labels a claim carries, in a fixed order. */
export function claimLevels(claim: Claim): EvidenceLevel[] {
  return evidenceOrder.filter((level) => claim.evidence.some((entry) => entry.level === level));
}

/** A lesson is verified when each of its claims has evidence. */
export function isVerified(claims: Claim[]): boolean {
  return (
    claims.length > 0 && claims.every((claim) => claimLevels(claim).some((level) => level !== "unverified"))
  );
}

export type ExampleState =
  { state: "tested"; run: Run } | { state: "failed"; run: Run } | { state: "not-tested" };

/**
 * An example is "tested" only while a passing run exists for the same text and version.
 * A changed example has another hash, so it loses the label by itself.
 */
export function exampleState(
  example: Example,
  hash: string,
  runs: Iterable<Run>,
  version: string,
): ExampleState {
  const matching = [...runs]
    .filter((run) => run.example === example.id && run.version === version && run.exampleHash === hash)
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  const latest = matching[0];
  if (!latest) return { state: "not-tested" };
  return { state: latest.result === "pass" ? "tested" : "failed", run: latest };
}

/** The address of a source. Repository sources always name a commit. */
export function sourceUrl(source: Source): string {
  if (source.kind === "article") return source.url;
  const [first, last] = source.lines?.split("-") ?? [];
  const anchor = first ? `#L${first}${last ? `-L${last}` : ""}` : "";
  const rendered = /\.(adoc|md)$/.test(source.path);
  const path = source.path.split("/").map(encodeURIComponent).join("/");
  return `https://github.com/${source.repository}/blob/${source.commit}/${path}${rendered ? "?plain=1" : ""}${anchor}`;
}
