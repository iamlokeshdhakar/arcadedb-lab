import { existsSync } from "node:fs";
import { join } from "node:path";
import { portIsFree, sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";
import { port } from "../src/server.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  await server.rows("Shop", "CREATE DOCUMENT TYPE Item");
  const ways: Record<string, () => unknown> = {
    "Ctrl+C": () => server.stop(),
    kill: () => process.kill(server.pid, "SIGTERM"),
    shutdown: () => server.request("POST", "server", { command: "shutdown" }),
    "kill -9": () => server.crash(),
  };
  const lines: string[] = [];
  for (const [name, end] of Object.entries(ways)) {
    await server.rows("Shop", "INSERT INTO Item SET n = 1");
    const { pid } = server;
    await end();
    for (let attempt = 0; attempt < 200 && existsSync(`/proc/${pid}`); attempt++) await sleep(50);
    for (let attempt = 0; attempt < 100 && !(await portIsFree(port)); attempt++) await sleep(50);
    const open = existsSync(join(server.home, "databases/Shop/database.lck"));
    lines.push(`${name}: ${open ? "database.lck is still there" : "closed in order"}`);
    await server.start();
  }
  return lines.join("\n");
};

export default script;
