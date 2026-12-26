import { Agent, request } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { columns, round } from "../src/load.ts";
import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";
import { port } from "../src/server.ts";

const seconds = 6;

/** Sends a fixed number of requests each second, whether the earlier ones are answered or not. */
const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await purchases(server, "Shop", 200_000);
  await server.rows("Shop", "CREATE INDEX ON Purchase (customer) NOTUNIQUE");
  const agent = new Agent({ keepAlive: true, maxSockets: 64 });
  let nr = 200_000;
  const send = (turn: number, planned: number) =>
    new Promise<number>((done, failed) => {
      // Four of five visitors look, and one buys.
      const buys = turn % 5 === 0;
      const customer = (turn * 7919) % 5000;
      const command = buys
        ? `INSERT INTO Purchase SET nr = ${nr++}, customer = ${customer}, price = 5`
        : "SELECT nr, price FROM Purchase WHERE customer = :customer ORDER BY nr DESC LIMIT 10";
      const options = {
        host: "127.0.0.1",
        port,
        path: `/api/v1/${buys ? "command" : "query"}/Shop`,
        method: "POST",
        agent,
        auth: `root:${password}`,
      };
      const sent = request(options, (response) => {
        response.resume();
        // The clock starts when the visitor came, not when there was time to send the request.
        response.on("end", () =>
          response.statusCode === 200
            ? done(performance.now() - planned)
            : failed(new Error(`The server answered ${response.statusCode}`)),
        );
      });
      sent.on("error", failed);
      sent.end(JSON.stringify({ language: "sql", command, params: buys ? {} : { customer } }));
    });
  const run = async (rate: number, length: number) => {
    const waiting: Promise<number>[] = [];
    const start = performance.now();
    while (performance.now() - start < length * 1000) {
      while (waiting.length < ((performance.now() - start) / 1000) * rate) {
        waiting.push(send(waiting.length, start + (waiting.length / rate) * 1000));
      }
      await sleep(1);
    }
    const times = (await Promise.all(waiting)).sort((a, b) => a - b);
    const at = (share: number) => times[Math.floor((times.length - 1) * share)] ?? NaN;
    return [`${rate.toLocaleString("en-US")} a second`, `${round(at(0.5))} ms`, `${round(at(0.99))} ms`];
  };
  await run(1000, 10);
  const rows = [["Visitors", "Half are faster than", "99 of 100 are faster than"]];
  for (const rate of [1000, 2000, 4000, 6000, 8000]) rows.push(await run(rate, seconds));
  agent.destroy();
  return columns(rows);
};

export default script;
