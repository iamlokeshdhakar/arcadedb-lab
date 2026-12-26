import { statSync } from "node:fs";
import { pagesFor } from "../src/metrics.ts";
import { filesOf } from "../src/pages.ts";
import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const kinds: Record<string, string> = { numtidx: "new entries", nuctidx: "compacted", bfidx: "filter" };

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.stop();
  // 0 keeps ArcadeDB from compacting by itself, so that the first look shows the state before.
  await server.start({ settings: ["-Darcadedb.indexCompactionMinPagesSchedule=0"] });
  await server.database("Grow");
  await server.rows("Grow", "CREATE DOCUMENT TYPE Reading");
  await server.rows("Grow", "CREATE PROPERTY Reading.n INTEGER");
  await server.rows("Grow", "CREATE INDEX ON Reading (n) NOTUNIQUE");
  for (let part = 0; part < 12; part++) {
    const from = part * 20_000;
    await server.rows(
      "Grow",
      `BEGIN; LET $i = ${from}; WHILE ($i < ${from + 20_000}) { INSERT INTO Reading SET n = ($i * 7919) % 1000003; LET $i = $i + 1; } COMMIT;`,
      "sqlscript",
    );
  }
  const lines: string[] = [];
  const look = async (when: string, settings: string[]) => {
    await server.stop();
    await server.start({ settings });
    const files = filesOf(server.home, "Grow").flatMap(({ name, path }) => {
      const kind = kinds[name.split(".").at(-1) ?? ""];
      const pageSize = Number(name.split(".").at(-3));
      return kind ? [`${kind} ${statSync(path).size / pageSize} pages`] : [];
    });
    const read = await pagesFor(server, () =>
      server.rows("Grow", "SELECT count(*) FROM Reading WHERE n = 5"),
    );
    lines.push(
      `${when}: ${files.join(", ")}`,
      `  looking for one number that isn’t there: ${read} pages read`,
    );
  };
  await look("After 240,000 inserts", []);
  // The next commit finds ten full pages or more and has them compacted in the background.
  await server.rows("Grow", "INSERT INTO Reading SET n = 1");
  await sleep(8000);
  await look("After one more insert and a moment", []);
  return lines.join("\n");
};

export default script;
