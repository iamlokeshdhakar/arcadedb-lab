import { columns, load, round } from "../src/load.ts";
import { pagesRead, processorSeconds } from "../src/metrics.ts";
import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await purchases(server, "Shop", 200_000);
  const command = "SELECT nr, price FROM Purchase WHERE customer = :customer ORDER BY nr DESC LIMIT 10";
  const next = (turn: number) => ({
    path: "query/Shop",
    body: { language: "sql", command, params: { customer: (turn * 7919) % 5000 } },
  });
  const rows = [["Change", "Answers/s", "Middle", "99 of 100", "Pages read", "Cores busy"]];
  const measure = async (name: string) => {
    await load({ clients: 4, seconds: 5, password, next });
    const pages = await pagesRead(server);
    const busy = processorSeconds(server);
    const seconds = 6;
    const result = await load({ clients: 4, seconds, password, next });
    if (result.others.size > 0) throw new Error(`Refused: ${[...result.others].join()}`);
    rows.push([
      name,
      round(result.rate),
      `${round(result.percentile(0.5))} ms`,
      `${round(result.percentile(0.99))} ms`,
      (((await pagesRead(server)) - pages) / (result.rate * seconds)).toFixed(1),
      ((processorSeconds(server) - busy) / seconds).toFixed(1),
    ]);
  };
  const cache = async (megabytes: number) => {
    await server.stop();
    await server.start({ settings: [`-Darcadedb.maxPageRAM=${megabytes}`] });
  };
  await cache(8);
  await measure("None");
  await cache(256);
  await measure("1. A larger page cache");
  await server.rows("Shop", "CREATE INDEX ON Purchase (customer) NOTUNIQUE");
  await measure("2. An index on customer");
  await cache(8);
  await measure("3. The small cache again");
  return columns(rows);
};

export default script;
