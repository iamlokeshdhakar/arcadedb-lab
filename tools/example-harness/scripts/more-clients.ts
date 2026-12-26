import { columns, load, round } from "../src/load.ts";
import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await purchases(server, "Shop", 10_000);
  const command = "SELECT sum(price) AS total FROM Purchase WHERE customer = :customer";
  const next = (turn: number) => ({
    path: "query/Shop",
    body: { language: "sql", command, params: { customer: turn % 5000 } },
  });
  await load({ clients: 4, seconds: 8, password, next });
  const rows = [["Clients", "Answers each second", "Middle answer", "99 of 100"]];
  for (const clients of [1, 2, 4, 8, 16, 32]) {
    const result = await load({ clients, seconds: 5, password, next });
    if (result.others.size > 0) throw new Error(`Refused: ${[...result.others].join()}`);
    rows.push([
      String(clients),
      round(result.rate),
      `${round(result.percentile(0.5))} ms`,
      `${round(result.percentile(0.99))} ms`,
    ]);
  }
  return columns(rows);
};

export default script;
