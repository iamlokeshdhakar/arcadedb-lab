import { createHash } from "node:crypto";
import { exampleText } from "./example-text.ts";
import type { Example } from "./schemas.ts";

/**
 * The part of an example that a recorded run vouches for: what is run on that version, what
 * must come back, and everything that ran before it in the same session.
 */
export function exampleHash(
  example: Example,
  version: string,
  examples: ReadonlyMap<string, Example> = new Map(),
  seen: readonly string[] = [],
): string {
  const { setup, statement, expected } = exampleText(example, version);
  const before = example.after && !seen.includes(example.id) ? examples.get(example.after) : undefined;
  const parts = [
    example.language,
    setup ?? "",
    statement,
    expected ?? "",
    example.outcome,
    example.needs,
    example.database ?? "",
    example.script ?? "",
    example.keepsRunning ?? null,
    example.answers,
    before ? exampleHash(before, version, examples, [...seen, example.id]) : "",
    ...(example.settings.length > 0 ? [example.settings] : []),
  ];
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}
