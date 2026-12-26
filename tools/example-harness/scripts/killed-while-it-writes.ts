import { filesOf } from "../src/pages.ts";
import { sleep } from "../src/processes.ts";
import { begin } from "../src/transaction.ts";
import type { Script } from "../src/script.ts";

/** Kills the process. The computer keeps running, so this says nothing about a power cut. */
const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Crash");
  await server.rows("Crash", "CREATE DOCUMENT TYPE Seat");
  const answered: string[] = [];
  let running = true;
  const client = async (name: number) => {
    for (let i = 0; running; i++) {
      const pair = `${name}-${i}`;
      const both = `BEGIN; INSERT INTO Seat SET pair = '${pair}'; INSERT INTO Seat SET pair = '${pair}'; COMMIT;`;
      const answer = await server.command("Crash", "sqlscript", both).catch(() => undefined);
      if (answer?.status === 200) answered.push(pair);
    }
  };
  const open = await begin(server, "Crash");
  await open.run("INSERT INTO Seat SET pair = 'open'");
  const clients = Array.from({ length: 8 }, (_, name) => client(name));
  await sleep(3000);
  const before = [...answered];
  await server.crash();
  running = false;
  await Promise.all(clients);
  const names = filesOf(server.home, "Crash").map(({ name }) => name);
  await server.start();
  // The lines of the start that speak of this database, without date and place.
  const said = server.output.split("\n").filter((line) => line.includes("'Crash'") || /recover/i.test(line));
  const rows = await server.rows("Crash", "SELECT pair, count(*) AS n FROM Seat GROUP BY pair LIMIT 100000");
  const stored = new Map(rows.map(({ pair, n }) => [String(pair), Number(n)]));
  if (before.length < 50) throw new Error(`Only ${before.length} commits before the kill`);
  return [
    `Left in the folder: ${names.filter((n) => n === "database.lck").join()}, ${names.some((n) => n.endsWith(".wal")) ? "log files" : "no log"}`,
    ...said.map((line) => line.replace(/^.*?(?=Database '|Started|Recovery of)/, "")),
    `Commits that were answered, then missing: ${answered.filter((pair) => !stored.has(pair)).length}`,
    `Pairs of which only half is there: ${[...stored.values()].filter((n) => n !== 2).length}`,
    `Seat of the open transaction: ${stored.has("open") ? "there" : "not there"}`,
  ].join("\n");
};

export default script;
