import { pagesRead } from "../src/metrics.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Cache");
  await server.rows("Cache", "CREATE DOCUMENT TYPE Visit");
  const loop = "LET $i = 0; WHILE ($i < 20000) { INSERT INTO Visit SET n = $i; LET $i = $i + 1; }";
  await server.rows("Cache", `BEGIN; ${loop} COMMIT;`, "sqlscript");
  await server.stop();
  await server.start();
  const lines: string[] = [];
  for (const time of ["First", "Second"]) {
    const before = await pagesRead(server);
    const [row] = await server.rows("Cache", "SELECT sum(n) AS total FROM Visit");
    const read = (await pagesRead(server)) - before;
    lines.push(`${time} time: total ${String(row?.total)}, ${read} pages read from the file`);
  }
  return lines.join("\n");
};

export default script;
