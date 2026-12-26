import { filesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Hub");
  await server.rows("Hub", "CREATE VERTEX TYPE Person");
  await server.rows("Hub", "CREATE EDGE TYPE Follows");
  await server.rows("Hub", "CREATE VERTEX Person SET name = 'Star'");
  const lines: string[] = [];
  const follow = async (from: number, to: number) => {
    await server.rows(
      "Hub",
      `BEGIN; LET $hub = SELECT FROM Person WHERE name = 'Star'; LET $i = ${from}; WHILE ($i < ${to}) { LET $p = CREATE VERTEX Person SET number = $i; CREATE EDGE Follows FROM $p TO $hub; LET $i = $i + 1; } COMMIT;`,
      "sqlscript",
    );
    const stripes = filesOf(server.home, "Hub").filter(({ name }) => name.includes("_sn_stripe_")).length;
    const rows = await server.rows(
      "Hub",
      "SELECT expand(in('Follows')) FROM Person WHERE name = 'Star' LIMIT 100000",
    );
    const numbers = rows.map(({ number }) => Number(number));
    const newestFirst = numbers.every((n, i) => i === 0 || n < (numbers[i - 1] ?? 0));
    lines.push(
      `${numbers.length} followers: ${stripes} files for stripes, ${newestFirst ? "newest first" : "in mixed order"}`,
    );
  };
  await follow(0, 3000);
  await follow(3000, 10_000);
  return lines.join("\n");
};

export default script;
