import { readFileSync } from "node:fs";
import { mask } from "../src/names.ts";
import { filesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Rest");
  const run = async (...statements: string[]) => {
    for (const statement of statements) await server.rows("Rest", statement);
  };
  const holders = async () => {
    await server.stop();
    const names = filesOf(server.home, "Rest")
      .filter(({ path }) => readFileSync(path).includes("Zubeida"))
      .map(({ name }) => mask(name));
    await server.start();
    return names.join(", ") || "none";
  };
  await run(
    "CREATE DOCUMENT TYPE Guest",
    "INSERT INTO Guest SET name = 'Asha'",
    "INSERT INTO Guest SET name = 'Begum Fatima Zubeida'",
    "UPDATE Guest SET name = 'x' WHERE name = 'Begum Fatima Zubeida'",
    "DELETE FROM Guest WHERE name = 'x'",
  );
  const lines = [`After the delete and a normal stop: ${await holders()}`];
  await run("CHECK DATABASE COMPRESS");
  lines.push(`After CHECK DATABASE COMPRESS: ${await holders()}`);
  return lines.join("\n");
};

export default script;
