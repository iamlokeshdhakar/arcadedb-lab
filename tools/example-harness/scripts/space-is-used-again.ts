import { statSync } from "node:fs";
import { filesOf } from "../src/pages.ts";
import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Space");
  await server.rows("Space", "CREATE DOCUMENT TYPE Visit");
  const insert = () =>
    server.rows(
      "Space",
      "BEGIN; LET $i = 0; WHILE ($i < 20000) { INSERT INTO Visit SET n = $i; LET $i = $i + 1; } COMMIT;",
      "sqlscript",
    );
  const lines: string[] = [];
  const size = async (what: string) => {
    await sleep(2500);
    const file = filesOf(server.home, "Space").find(({ name }) => name.startsWith("Visit_0."));
    if (!file) throw new Error("No bucket");
    const [row] = await server.rows("Space", "SELECT count(*) AS n FROM Visit");
    lines.push(`${what}: ${String(row?.n)} records, ${statSync(file.path).size / 65536} pages`);
  };
  await insert();
  await size("20,000 inserted");
  await server.rows("Space", "DELETE FROM Visit");
  await size("All deleted");
  await insert();
  await size("20,000 inserted again");
  await server.rows("Space", "DELETE FROM Visit");
  await server.rows("Space", "CHECK DATABASE COMPRESS");
  await size("Deleted and compressed");
  return lines.join("\n");
};

export default script;
