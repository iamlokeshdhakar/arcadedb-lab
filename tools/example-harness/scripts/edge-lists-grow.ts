import { filesOf, pagesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Lists");
  for (const statement of [
    "CREATE VERTEX TYPE Person",
    "CREATE EDGE TYPE Knows",
    "CREATE VERTEX Person SET name = 'Asha'",
  ]) {
    await server.rows("Lists", statement);
  }
  const lines: string[] = [];
  let edges = 0;
  for (const target of [1, 10, 100, 1000]) {
    await server.rows(
      "Lists",
      `BEGIN; LET $a = SELECT FROM Person WHERE name = 'Asha'; LET $i = ${edges}; WHILE ($i < ${target}) { LET $b = CREATE VERTEX Person SET number = $i; CREATE EDGE Knows FROM $a TO $b; LET $i = $i + 1; } COMMIT;`,
      "sqlscript",
    );
    edges = target;
    await server.stop();
    const sizes = pagesOf(server.home, "Lists", "Person_0_out_edges").flatMap(({ slots }) =>
      slots.filter(({ size }) => size > 0).map(({ size }) => size),
    );
    await server.start();
    lines.push(`${target} edges: ${sizes.length} pieces, ${sizes.join(" + ")} bytes`);
  }
  const names = filesOf(server.home, "Lists").filter(({ name }) => name.includes("edges"));
  lines.push(...names.map(({ name }) => name));
  return lines.join("\n");
};

export default script;
