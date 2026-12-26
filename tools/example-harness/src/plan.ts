import type { Example } from "@lab/content-schema";

/** Groups examples into sessions. Each one starts clean and holds a chain of examples. */
export function sessionsOf(examples: ReadonlyMap<string, Example>): Example[][] {
  const usable = [...examples.values()].filter((example) => !example.notRun);
  const ids = new Set(usable.map((example) => example.id));
  const last = usable.filter((example) => !usable.some((other) => other.after === example.id));
  return last.flatMap((end) => {
    const chain: Example[] = [];
    for (let at: Example | undefined = end; at; at = at.after ? examples.get(at.after) : undefined) {
      if (!ids.has(at.id)) return [];
      chain.unshift(at);
    }
    return [chain];
  });
}
