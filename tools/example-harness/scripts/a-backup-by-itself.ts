import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

/** A backup each minute, of which only the newest is kept. */
const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  await server.stop();
  const plan = {
    version: 1,
    enabled: true,
    defaults: { schedule: { type: "frequency", frequencyMinutes: 1 }, retention: { maxFiles: 1 } },
  };
  writeFileSync(join(server.home, "config/backup.json"), JSON.stringify(plan));
  await server.start();
  const folder = join(server.home, "backups/Shop");
  const files = () => (existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".zip")) : []);
  const next = async (old?: string) => {
    for (let attempt = 0; attempt < 180; attempt++) {
      const [first, ...more] = files();
      if (first && first !== old && more.length === 0) return first;
      await sleep(500);
    }
    throw new Error(`No new backup: ${files().join()}`);
  };
  const first = await next();
  await next(first);
  return "After the first minute: 1 backup\nAfter the second minute: 1 backup, a newer one";
};

export default script;
