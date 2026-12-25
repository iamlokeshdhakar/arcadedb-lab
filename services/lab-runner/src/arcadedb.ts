import { request, type Agent } from "node:http";
import { limits } from "./limits.ts";

export interface Answer {
  status: number;
  body: Record<string, unknown>;
  /** The transaction that a `begin` opened. */
  transaction?: string;
}

const header = "arcadedb-session-id";

export class TooLong extends Error {}
export class TooLarge extends Error {}

export interface Login {
  name: string;
  password: string;
}

/** The HTTP API of one ArcadeDB. */
export class ArcadeDb {
  private readonly agent: Agent;

  constructor(agent: Agent) {
    this.agent = agent;
  }

  send(
    login: Login | null,
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    milliseconds: number = limits.hardStopMs,
    transaction?: string,
  ): Promise<Answer> {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    return new Promise((done, fail) => {
      const call = request({
        agent: this.agent,
        method,
        path: `/api/v1/${path}`,
        headers: {
          host: "127.0.0.1",
          ...(login && {
            authorization: `Basic ${Buffer.from(`${login.name}:${login.password}`).toString("base64")}`,
          }),
          ...(transaction && { [header]: transaction }),
          ...(data && { "content-type": "application/json", "content-length": data.length }),
        },
      });
      const timer = setTimeout(() => call.destroy(new TooLong("No answer in time")), milliseconds);
      call.on("error", (error) => {
        clearTimeout(timer);
        fail(error);
      });
      call.on("response", (response) => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > limits.answerBytes) call.destroy(new TooLarge("The answer is too large"));
          else chunks.push(chunk);
        });
        response.on("error", (error) => {
          clearTimeout(timer);
          fail(error);
        });
        response.on("end", () => {
          clearTimeout(timer);
          const text = Buffer.concat(chunks).toString("utf8");
          const opened = response.headers[header];
          try {
            done({
              status: response.statusCode ?? 0,
              body: text ? (JSON.parse(text) as Answer["body"]) : {},
              ...(typeof opened === "string" && { transaction: opened }),
            });
          } catch {
            fail(new Error("ArcadeDB did not answer with JSON"));
          }
        });
      });
      call.end(data ?? undefined);
    });
  }
}
