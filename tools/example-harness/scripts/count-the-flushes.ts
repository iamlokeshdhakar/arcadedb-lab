import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

/** Counts the calls that force a file to the disk. It needs strace, and the right to watch the server. */
const script: Script = async ({ server, folder }) => {
  if (!server) throw new Error("This script needs a server");
  const lines: string[] = [];
  for (const flush of [0, 1, 2]) {
    await server.stop();
    await server.start({ settings: [`-Darcadedb.txWalFlush=${flush}`] });
    await server.database("Flush");
    await server.rows("Flush", "CREATE DOCUMENT TYPE Visit IF NOT EXISTS");
    const insert = () => server.rows("Flush", "INSERT INTO Visit SET x = 1");
    for (let i = 0; i < 20; i++) await insert();
    await sleep(2500);
    const count = async (work: () => Promise<unknown>) => {
      const file = join(folder, "trace");
      const calls = ["-e", "trace=fsync,fdatasync"];
      const watch = spawn("strace", ["-f", "-y", ...calls, "-o", file, "-p", String(server.pid)]);
      await sleep(1500);
      await work();
      const ended = new Promise((done) => watch.once("exit", done));
      watch.kill("SIGINT");
      await ended;
      return (readFileSync(file, "utf8").match(/(?:fsync|fdatasync)\(\d+<[^>]*\.wal/g) ?? []).length;
    };
    const alone = await count(async () => {
      for (let i = 0; i < 100; i++) await insert();
    });
    const client = async () => {
      for (let i = 0; i < 25; i++) await insert();
    };
    const together = await count(() => Promise.all(Array.from({ length: 16 }, client)));
    lines.push(
      `txWalFlush ${flush}: ${alone} for 100 commits of one client, ${together} for 400 commits of 16 clients`,
    );
  }
  return lines.join("\n");
};

export default script;
