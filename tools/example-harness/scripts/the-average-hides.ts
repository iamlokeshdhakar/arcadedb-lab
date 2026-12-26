import { columns, load, round } from "../src/load.ts";
import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await purchases(server, "Shop", 100_000);
  await server.rows("Shop", "CREATE INDEX ON Purchase (nr) UNIQUE");
  const fast = "SELECT price FROM Purchase WHERE nr = :nr";
  const slow = "SELECT sum(price) AS total FROM Purchase WHERE customer = :nr";
  const next = (turn: number) => ({
    path: "query/Shop",
    body: { language: "sql", command: turn % 50 === 0 ? slow : fast, params: { nr: turn % 5000 } },
  });
  await load({ clients: 2, seconds: 8, password, next });
  const result = await load({ clients: 2, seconds: 15, password, next });
  return columns([
    ["Average", `${round(result.average)} ms`],
    ["50 of 100 answers took at most", `${round(result.percentile(0.5))} ms`],
    ["95 of 100", `${round(result.percentile(0.95))} ms`],
    ["99 of 100", `${round(result.percentile(0.99))} ms`],
  ]);
};

export default script;
