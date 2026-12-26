import { cpSync } from "node:fs";
import { join } from "node:path";
import type { Script } from "../src/script.ts";

/** A second, fresh installation gets the backup of the first one. The first one isn't touched. */
const script: Script = async ({ server, install }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  await server.rows("Shop", "CREATE VERTEX TYPE Customer");
  await server.rows("Shop", "CREATE PROPERTY Customer.name STRING");
  await server.rows("Shop", "CREATE INDEX ON Customer (name) UNIQUE");
  await server.rows("Shop", "INSERT INTO Customer (name) VALUES ('Ana'), ('Ben'), ('Cem')");
  const questions = ["SELECT count(*) AS n FROM Customer", "SELECT name FROM Customer WHERE name = 'Ben'"];
  const ask = async (from: typeof server) => {
    const answers: string[] = [];
    for (const question of questions) answers.push(JSON.stringify(await from.rows("Shop", question)));
    return answers.join(" ");
  };
  const before = await ask(server);
  const made = await server.request("POST", "server", { command: "trigger backup Shop" });
  await server.stop();

  const fresh = await install();
  cpSync(join(server.home, "backups"), join(fresh.home, "backups"), { recursive: true });
  await fresh.start();
  const restored = await fresh.request("POST", "server", {
    command: `restore backup Shop ${String(made.body.backupFile)} as Shop`,
  });
  if (restored.status !== 200) throw new Error(JSON.stringify(restored.body));
  const after = await ask(fresh);
  const [check] = await fresh.rows("Shop", "CHECK DATABASE");
  return `Before: ${before}\nAfter:  ${after}\nErrors found by CHECK DATABASE: ${String(check?.totalErrors)}`;
};

export default script;
