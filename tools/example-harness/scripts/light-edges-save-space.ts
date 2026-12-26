import { statSync } from "node:fs";
import { filesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const lines: string[] = [];
  for (const [kind, words] of [
    ["Regular", ""],
    ["Lightweight", " LIGHTWEIGHT"],
  ] as const) {
    await server.database(kind);
    await server.rows(kind, "CREATE VERTEX TYPE Person");
    await server.rows(kind, `CREATE EDGE TYPE Follows${words}`);
    await server.rows(
      kind,
      "BEGIN; LET $i = 0; WHILE ($i < 200) { CREATE VERTEX Person SET n = $i; LET $i = $i + 1; } COMMIT;",
      "sqlscript",
    );
    for (let from = 0; from < 200; from += 20) {
      await server.rows(
        kind,
        `CREATE EDGE Follows FROM (SELECT FROM Person WHERE n >= ${from} AND n < ${from + 20}) TO (SELECT FROM Person WHERE n < 100)`,
      );
    }
    const [row] = await server.rows(kind, "SELECT sum(out('Follows').size()) AS n FROM Person");
    await server.stop();
    await server.start();
    const kilobytes = (start: string) => {
      const files = filesOf(server.home, kind).filter(({ name }) => name.startsWith(start));
      return files.reduce((sum, { path }) => sum + statSync(path).size, 0) / 1024;
    };
    lines.push(
      `${kind}: ${String(row?.n)} edges, records of the edges ${kilobytes("Follows_0.")} KB, lists of the vertices ${kilobytes("Person_0_")} KB`,
    );
  }
  return lines.join("\n");
};

export default script;
