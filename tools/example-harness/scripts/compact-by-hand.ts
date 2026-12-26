import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Compact");
  await server.rows("Compact", "CREATE DOCUMENT TYPE Reading");
  await server.rows("Compact", "CREATE PROPERTY Reading.n INTEGER");
  await server.rows("Compact", "CREATE INDEX ON Reading (n) NOTUNIQUE");
  const insert =
    "BEGIN; LET $i = 0; WHILE ($i < 30000) { INSERT INTO Reading SET n = $i; LET $i = $i + 1; } COMMIT;";
  for (let i = 0; i < 2; i++) await server.rows("Compact", insert, "sqlscript");
  const lines: string[] = [];
  for (const statement of ["COMPACT INDEX `Reading[n]`", "REBUILD INDEX `Reading[n]`"]) {
    const { status, body } = await server.command("Compact", "sql", statement);
    const why = String(body.detail ?? "")
      .split(" -> ")
      .at(-1);
    lines.push(`${statement}: ${status}${why ? `, ${why}` : ""}`);
  }
  return lines.join("\n");
};

export default script;
