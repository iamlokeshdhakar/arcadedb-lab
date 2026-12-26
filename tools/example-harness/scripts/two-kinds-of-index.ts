import { statSync } from "node:fs";
import { pagesFor } from "../src/metrics.ts";
import { filesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Kinds");
  for (const statement of [
    "CREATE DOCUMENT TYPE Item",
    "CREATE PROPERTY Item.a INTEGER",
    "CREATE PROPERTY Item.b INTEGER",
    "CREATE INDEX ON Item (a) UNIQUE",
    "CREATE INDEX ON Item (b) UNIQUE_HASH",
  ]) {
    await server.rows("Kinds", statement);
  }
  for (let from = 0; from < 120_000; from += 20_000) {
    await server.rows(
      "Kinds",
      `BEGIN; LET $i = ${from}; WHILE ($i < ${from + 20_000}) { LET $n = ($i * 7919) % 1000003; INSERT INTO Item SET a = $n, b = $n; LET $i = $i + 1; } COMMIT;`,
      "sqlscript",
    );
  }
  await server.stop();
  await server.start();
  const files = filesOf(server.home, "Kinds").filter(({ name }) => name.endsWith("idx"));
  const lines = files.map(({ name, path }) => {
    const parts = name.split(".");
    return `${parts.at(-1)}: pages of ${parts.at(-3)} bytes, ${Math.round(statSync(path).size / 1024)} KB`;
  });
  for (const property of ["a", "b"]) {
    const read = await pagesFor(server, () =>
      server.rows("Kinds", `SELECT count(*) FROM Item WHERE ${property} = 5`),
    );
    lines.push(`WHERE ${property} = 5: ${read} pages read`);
  }
  return lines.join("\n");
};

export default script;
