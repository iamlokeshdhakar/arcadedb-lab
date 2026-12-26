import { filesOf, logOf, pagesOf } from "../src/pages.ts";
import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Trace");
  await server.rows("Trace", "CREATE DOCUMENT TYPE City");
  await server.rows("Trace", "INSERT INTO City SET name = 'first'");
  await server.stop();
  await server.start();
  const lines: string[] = [];
  for (const statement of [
    "INSERT INTO City SET name = 'Goa'",
    "UPDATE City SET name = 'Leh' WHERE name = 'Goa'",
    "UPDATE City SET name = 'Thiruvananthapuram' WHERE name = 'Leh'",
    "DELETE FROM City WHERE name = 'Thiruvananthapuram'",
  ]) {
    await server.rows("Trace", statement);
    await sleep(1500);
    const entry = filesOf(server.home, "Trace")
      .filter(({ name }) => name.endsWith(".wal"))
      .flatMap(({ path }) => logOf(path))
      .sort((a, b) => Number(a.transaction - b.transaction))
      .at(-1);
    const logged = entry?.changes.reduce((sum, { from, to }) => sum + to - from + 1, 0);
    const page = pagesOf(server.home, "Trace", "City_0")[0];
    const slot = page?.slots[1];
    const place = slot?.at ? `byte ${slot.at}, ${slot.size} bytes` : "free";
    lines.push(
      statement,
      `  log: ${logged} bytes of the page`,
      `  file: version ${page?.version}, place 1: ${place}`,
    );
  }
  return lines.join("\n");
};

export default script;
