import { pagesFor } from "../src/metrics.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Hop");
  for (const statement of [
    "CREATE VERTEX TYPE Person",
    "CREATE PROPERTY Person.name STRING",
    "CREATE INDEX ON Person (name) UNIQUE",
    "CREATE EDGE TYPE Knows",
  ]) {
    await server.rows("Hop", statement);
  }
  const friends = (name: string, count: number) =>
    server.rows(
      "Hop",
      `BEGIN; LET $a = CREATE VERTEX Person SET name = '${name}'; LET $i = 0; WHILE ($i < ${count}) { LET $b = CREATE VERTEX Person SET of = '${name}'; CREATE EDGE Knows FROM $a TO $b; LET $i = $i + 1; } COMMIT;`,
      "sqlscript",
    );
  const strangers = (count: number) =>
    server.rows(
      "Hop",
      `BEGIN; LET $i = 0; WHILE ($i < ${count}) { CREATE VERTEX Person SET of = 'nobody'; LET $i = $i + 1; } COMMIT;`,
      "sqlscript",
    );
  await friends("Asha", 10);
  await friends("Ben", 5000);
  const lines: string[] = [];
  const hop = async (name: string, when: string) => {
    await server.stop();
    await server.start();
    let n = 0;
    const find = await pagesFor(server, () =>
      server.rows("Hop", `SELECT FROM Person WHERE name = '${name}'`),
    );
    const read = await pagesFor(server, async () => {
      const rows = await server.rows("Hop", `SELECT expand(out('Knows')) FROM Person WHERE name = '${name}'`);
      n = rows.length;
    });
    lines.push(`${when}, ${name} with ${n} friends: ${find} pages to find ${name}, ${read} for the hop`);
  };
  await hop("Asha", "5,012 people");
  for (let i = 0; i < 5; i++) await strangers(20_000);
  await hop("Asha", "105,012 people");
  await hop("Ben", "105,012 people");
  return lines.join("\n");
};

export default script;
