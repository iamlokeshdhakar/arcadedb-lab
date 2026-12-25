/** Opens every cited repository source at its commit and checks the cited lines. Needs a network. */
import { resolve } from "node:path";
import { loadContent } from "../src/load.ts";

const content = loadContent(resolve(process.argv[2] ?? "content"), { includeDev: true });
const files = new Map<string, Promise<string[]>>();
const problems: string[] = [];

function open(url: string): Promise<string[]> {
  const known = files.get(url);
  if (known) return known;
  const loading = fetch(url, { signal: AbortSignal.timeout(20_000) }).then(async (response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.text()).split("\n");
  });
  files.set(url, loading);
  return loading;
}

const pinned = [...content.sources.values()].filter((source) => source.kind !== "article");
await Promise.all(
  pinned.map(async (source) => {
    const url = `https://raw.githubusercontent.com/${source.repository}/${source.commit}/${source.path}`;
    try {
      const lines = await open(url);
      const [first = 1, last = first] = (source.lines ?? `1-${lines.length}`).split("-").map(Number);
      if (last > lines.length) problems.push(`${source.id}: line ${last} is past the end (${lines.length})`);
      const cited = lines.slice(first - 1, last).join("\n");
      if (source.contains && !cited.includes(source.contains)) {
        problems.push(`${source.id}: lines ${source.lines} do not contain "${source.contains}"`);
      }
    } catch (error) {
      problems.push(`${source.id}: ${url} could not be read. ${(error as Error).message}`);
    }
  }),
);

if (problems.length > 0) {
  console.error(problems.map((problem) => `  - ${problem}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`${pinned.length} pinned sources open at their commit and contain the cited text.`);
}
