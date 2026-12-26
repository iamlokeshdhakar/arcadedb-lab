import { Agent, request } from "node:http";
import type { Script } from "../src/script.ts";
import { port } from "../src/server.ts";

const count = 2000;

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  await server.rows("Shop", "CREATE DOCUMENT TYPE Item");
  await server.rows("Shop", "CREATE PROPERTY Item.nr INTEGER");
  await server.rows("Shop", "CREATE INDEX ON Item (nr) UNIQUE");
  await server.rows(
    "Shop",
    `INSERT INTO Item (nr) VALUES ${Array.from({ length: 1000 }, (_, nr) => `(${nr})`).join()}`,
  );
  const ask = (agent: Agent, nr: number) =>
    new Promise<void>((done, failed) => {
      const sent = request(
        {
          port,
          host: "127.0.0.1",
          path: "/api/v1/query/Shop",
          method: "POST",
          agent,
          auth: `root:${password}`,
        },
        (response) => {
          response.resume();
          response.on("end", () =>
            response.statusCode === 200 ? done() : failed(new Error(String(response.statusCode))),
          );
        },
      );
      sent.on("error", failed);
      sent.end(
        JSON.stringify({ language: "sql", command: "SELECT nr FROM Item WHERE nr = :nr", params: { nr } }),
      );
    });
  const measure = async (keepAlive: boolean) => {
    const agent = new Agent({ keepAlive, maxSockets: 1 });
    const start = performance.now();
    for (let i = 0; i < count; i++) await ask(agent, i % 1000);
    agent.destroy();
    return performance.now() - start;
  };
  // Java gets faster while it runs, so the first round of each kind doesn't count.
  await measure(true);
  await measure(false);
  const middle = (values: number[]) => values.sort((a, b) => a - b)[1] ?? 0;
  const kept: number[] = [];
  const fresh: number[] = [];
  for (let round = 0; round < 3; round++) {
    fresh.push(await measure(false));
    kept.push(await measure(true));
  }
  const line = (name: string, ms: number) => `${name}: ${(ms / count).toFixed(2)} ms for each query`;
  return [
    line("A new connection for each query", middle(fresh)),
    line("One connection, kept open", middle(kept)),
  ].join("\n");
};

export default script;
