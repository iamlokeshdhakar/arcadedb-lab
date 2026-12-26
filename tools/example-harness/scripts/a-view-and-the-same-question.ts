import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const question = "MATCH (a:Person)-[:Knows]->(b:Person)<-[:Knows]-(c:Person) RETURN a.name AS a, c.name AS c";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("View");
  await server.rows("View", "CREATE VERTEX TYPE Person");
  await server.rows("View", "CREATE EDGE TYPE Knows");
  for (const name of ["Asha", "Ben", "Chitra"])
    await server.rows("View", `CREATE VERTEX Person SET name = '${name}'`);
  for (const name of ["Asha", "Ben"]) {
    await server.rows(
      "View",
      `CREATE EDGE Knows FROM (SELECT FROM Person WHERE name = '${name}') TO (SELECT FROM Person WHERE name = 'Chitra')`,
    );
  }
  const lines: string[] = [];
  const ask = async (when: string) => {
    const { body } = await server.command("View", "opencypher", `EXPLAIN ${question}`);
    const used = JSON.stringify(body).includes("GAV");
    const rows = await server.rows("View", question, "opencypher");
    const pairs = rows.map(({ a, c }) => `${String(a)} and ${String(c)}`).sort();
    lines.push(`${when}: ${used ? "uses the view" : "follows the edges"}, ${pairs.join(", ")}`);
  };
  await ask("Without a view");
  await server.rows(
    "View",
    "CREATE GRAPH ANALYTICAL VIEW people VERTEX TYPES (Person) EDGE TYPES (Knows) UPDATE MODE SYNCHRONOUS",
  );
  for (let i = 0; ; i++) {
    const [row] = await server.rows("View", "SELECT status FROM schema:graphAnalyticalViews");
    if (row?.status === "READY") break;
    if (i > 50) throw new Error(`The view is ${String(row?.status)}`);
    await sleep(200);
  }
  await ask("With the view");
  return lines.join("\n");
};

export default script;
