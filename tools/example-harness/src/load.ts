import { Agent, request } from "node:http";
import { port } from "./server.ts";

export interface Load {
  /** How many clients ask at the same time. Each one waits for its answer before it asks again. */
  clients: number;
  seconds: number;
  password: string;
  /** What to send. It gets a number that counts up. */
  next: (turn: number) => { path: string; body: unknown };
}

export interface Result {
  /** Answers with 200, each second. */
  rate: number;
  /** The time of an answer in milliseconds: at least this share of all answers was as fast or faster. */
  percentile: (share: number) => number;
  average: number;
  /** How often each other status came. */
  others: Map<number, number>;
}

/** Many clients on connections that stay open, for a fixed time. */
export async function load({ clients, seconds, password, next }: Load): Promise<Result> {
  const agent = new Agent({ keepAlive: true, maxSockets: clients });
  const times: number[] = [];
  const others = new Map<number, number>();
  let turn = 0;
  const send = (path: string, body: unknown) =>
    new Promise<number>((done, failed) => {
      const options = { host: "127.0.0.1", port, path: `/api/v1/${path}`, method: "POST", agent };
      const sent = request({ ...options, auth: `root:${password}` }, (response) => {
        response.resume();
        response.on("end", () => done(response.statusCode ?? 0));
      });
      sent.on("error", failed);
      sent.end(JSON.stringify(body));
    });
  const start = performance.now();
  const end = start + seconds * 1000;
  const client = async () => {
    while (performance.now() < end) {
      const { path, body } = next(turn++);
      const from = performance.now();
      const status = await send(path, body);
      if (status === 200) times.push(performance.now() - from);
      else others.set(status, (others.get(status) ?? 0) + 1);
    }
  };
  await Promise.all(Array.from({ length: clients }, client));
  const passed = (performance.now() - start) / 1000;
  agent.destroy();
  times.sort((a, b) => a - b);
  return {
    rate: times.length / passed,
    percentile: (share) => times[Math.min(times.length - 1, Math.floor(times.length * share))] ?? NaN,
    average: times.reduce((sum, time) => sum + time, 0) / times.length,
    others,
  };
}

/** Three digits are enough: more would only pretend to be exact. */
export function round(value: number): string {
  if (value >= 100) return Math.round(Number(value.toPrecision(3))).toLocaleString("en-US");
  return value >= 10 ? value.toFixed(0) : value.toPrecision(2);
}

/** Lines whose columns stand below each other. */
export function columns(rows: string[][]): string {
  const widths = rows[0]?.map((_, at) => Math.max(...rows.map((row) => row[at]?.length ?? 0))) ?? [];
  return rows
    .map((row) =>
      row
        .map((cell, at) => (at === 0 ? cell.padEnd(widths[at] ?? 0) : cell.padStart(widths[at] ?? 0)))
        .join("   "),
    )
    .join("\n");
}
