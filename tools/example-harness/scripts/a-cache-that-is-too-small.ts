import { columns, load, round } from "../src/load.ts";
import { pagesRead } from "../src/metrics.ts";
import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";

const count = 300_000;

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await purchases(server, "Shop", count);
  await server.rows("Shop", "CREATE INDEX ON Purchase (nr) UNIQUE");
  const command = "SELECT price FROM Purchase WHERE nr = :nr";
  // Steps of a large prime reach every part of the data, never two neighbors in a row.
  const next = (turn: number) => ({
    path: "query/Shop",
    body: { language: "sql", command, params: { nr: (turn * 104_729) % count } },
  });
  const rows = [["Page cache", "Lookups each second", "Middle answer", "Pages read for 100 lookups"]];
  for (const megabytes of [8, 256]) {
    await server.stop();
    await server.start({ settings: [`-Darcadedb.maxPageRAM=${megabytes}`] });
    await load({ clients: 2, seconds: 8, password, next });
    const before = await pagesRead(server);
    const seconds = 8;
    const result = await load({ clients: 2, seconds, password, next });
    const pages = ((await pagesRead(server)) - before) / (result.rate * seconds);
    rows.push([
      `${megabytes} MB`,
      round(result.rate),
      `${round(result.percentile(0.5))} ms`,
      (pages * 100).toFixed(0),
    ]);
  }
  return columns(rows);
};

export default script;
