import { columns, load, round } from "../src/load.ts";
import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await purchases(server, "Shop", 20_000);
  await server.stop();
  await server.start();
  const command = "SELECT sum(price) AS total FROM Purchase WHERE customer = :customer";
  const rows = [["Round", "Middle answer"]];
  for (let round_ = 1; round_ <= 8; round_++) {
    const result = await load({
      clients: 1,
      seconds: round_ < 5 ? 1 : 3,
      password,
      next: (turn) => ({
        path: "query/Shop",
        body: { language: "sql", command, params: { customer: turn % 5000 } },
      }),
    });
    rows.push([String(round_), `${round(result.percentile(0.5))} ms`]);
  }
  return columns(rows);
};

export default script;
