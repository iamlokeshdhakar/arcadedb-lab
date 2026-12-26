import { columns, load, round } from "../src/load.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await server.stop();
  await server.start({ settings: ["-Darcadedb.txWalFlush=1"] });
  await server.database("Shop");
  await server.rows("Shop", "CREATE DOCUMENT TYPE Reading");
  await server.rows("Shop", "CREATE PROPERTY Reading.nr LONG");
  await server.rows("Shop", "CREATE INDEX ON Reading (nr) UNIQUE");
  let nr = 0;
  const next = (size: number) => () => {
    const rows = Array.from({ length: size }, () => `(${nr++}, 21.5)`);
    return {
      path: "command/Shop",
      body: { language: "sql", command: `INSERT INTO Reading (nr, celsius) VALUES ${rows.join()}` },
    };
  };
  await load({ clients: 1, seconds: 5, password, next: next(100) });
  const rows = [["Rows in one commit", "Rows each second", "Middle answer"]];
  for (const size of [1, 10, 100, 1000, 5000, 20_000]) {
    const result = await load({ clients: 1, seconds: 5, password, next: next(size) });
    if (result.others.size > 0) throw new Error(`Refused: ${[...result.others].join()}`);
    rows.push([
      size.toLocaleString("en-US"),
      round(result.rate * size),
      `${round(result.percentile(0.5))} ms`,
    ]);
  }
  return columns(rows);
};

export default script;
