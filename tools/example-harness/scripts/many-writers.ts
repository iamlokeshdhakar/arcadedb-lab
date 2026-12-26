import { columns, load, round } from "../src/load.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await server.stop();
  await server.start({ settings: ["-Darcadedb.txWalFlush=1"] });
  await server.database("Shop");
  await server.rows("Shop", "CREATE DOCUMENT TYPE Reading");
  const next = (turn: number) => ({
    path: "command/Shop",
    body: { language: "sql", command: "INSERT INTO Reading SET nr = :nr", params: { nr: turn } },
  });
  await load({ clients: 8, seconds: 6, password, next });
  await load({ clients: 1, seconds: 4, password, next });
  const rows = [["Clients", "Inserts each second", "Middle answer"]];
  for (const clients of [1, 8, 32]) {
    const result = await load({ clients, seconds: 6, password, next });
    if (result.others.size > 0) throw new Error(`Refused: ${[...result.others].join()}`);
    rows.push([String(clients), round(result.rate), `${round(result.percentile(0.5))} ms`]);
  }
  return columns(rows);
};

export default script;
