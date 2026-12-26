import { readFileSync } from "node:fs";
import { mask } from "../src/names.ts";
import { filesOf } from "../src/pages.ts";
import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Word");
  for (const statement of [
    "CREATE DOCUMENT TYPE Guest",
    "CREATE PROPERTY Guest.name STRING",
    "CREATE INDEX ON Guest (name) NOTUNIQUE",
    "INSERT INTO Guest SET name = 'Zubeida'",
    "DELETE FROM Guest WHERE name = 'Zubeida'",
  ]) {
    await server.rows("Word", statement);
  }
  await sleep(1500);
  const holders = () =>
    filesOf(server.home, "Word")
      .filter(({ path }) => readFileSync(path).includes("Zubeida"))
      .map(({ name }) => mask(name))
      .join(", ") || "none";
  const lines = [`After the delete: ${holders()}`];
  await server.stop();
  lines.push(`After a normal stop: ${holders()}`);
  await server.start();
  const [index] = await server.rows(
    "Word",
    "SELECT name FROM schema:indexes WHERE typeName = 'Guest' LIMIT 1",
  );
  if (!index) throw new Error("No index");
  await server.rows("Word", "REBUILD INDEX `Guest[name]`");
  await server.stop();
  lines.push(`After REBUILD INDEX: ${holders()}`);
  return lines.join("\n");
};

export default script;
