import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import {
  actSchema,
  databaseSchema,
  executeSchema,
  roundSchema,
  startSchema,
  type ProblemBody,
  type Scenario,
} from "@lab/lab-schema";
import type { Driver } from "./driver.ts";
import { image } from "./content.ts";
import { Problem } from "./problem.ts";
import type { Registry } from "./registry.ts";

interface Options {
  registry: Registry;
  driver: Driver;
  token: string;
  scenarios: () => Scenario[];
  log?: (line: string) => void;
}

const bodyLimit = 64_000;

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > bodyLimit) throw new Problem("bad-request", "The request is too large.");
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new Problem("bad-request", "The request is not valid JSON.");
  }
}

interface Schema<T> {
  safeParse(
    value: unknown,
  ): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
}

function parse<T>(schema: Schema<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new Problem("bad-request", result.error.issues[0]?.message ?? "The request is not complete.");
}

const same = (one: string, two: string) => {
  const [a, b] = [Buffer.from(one), Buffer.from(two)];
  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * The runner's HTTP interface. Only the web app on this computer calls it, with a token.
 * A learner is known by a value that the web app keeps in a cookie.
 */
export function createRunner({ registry, driver, token, scenarios, log = () => undefined }: Options): Server {
  const scenarioOf = (id: string) => {
    const scenario = scenarios().find((candidate) => candidate.id === id);
    if (!scenario) throw new Problem("bad-request", "This scenario does not exist.");
    return scenario;
  };

  async function answer(request: IncomingMessage): Promise<unknown> {
    // A page in a browser always names its origin, and none may call the runner directly.
    if (request.headers.origin) throw new Problem("bad-request", "Not for browsers.");
    if (!same(request.headers.authorization ?? "", `Bearer ${token}`))
      throw new Problem("bad-request", "No access.");
    const { pathname } = new URL(request.url ?? "/", "http://runner");
    const [first, id = "", action = "", name = "", one, two] = pathname
      .split("/")
      .filter(Boolean)
      .map(decodeURIComponent);
    const route = `${request.method} ${[first, id && ":id", action, name && ":name"].filter(Boolean).join("/")}`;

    if (route === "GET health") return { problem: await driver.problem(image.name), sessions: registry.size };

    const owner = request.headers["x-lab-learner"];
    if (typeof owner !== "string" || !/^[A-Za-z0-9_-]{32,64}$/.test(owner)) {
      throw new Problem("bad-request", "The learner is missing.");
    }
    if (route === "GET sessions") return registry.of(owner).map((session) => session.view());
    if (route === "POST sessions") {
      const { scenario } = parse(startSchema, await readBody(request));
      return (await registry.start(owner, scenarioOf(scenario))).view();
    }

    const session = registry.find(owner, id);
    switch (route) {
      case "POST sessions/:id/execute": {
        const body = parse(executeSchema, await readBody(request));
        registry.count(owner);
        const outcome = await session.execute(body);
        // Never the statement: a learner may paste private data.
        const result = outcome.failure?.kind ?? "ok";
        log(`${session.id.slice(0, 8)} ${body.language} ${outcome.milliseconds} ms ${result}`);
        return outcome;
      }
      case "POST sessions/:id/act": {
        const body = parse(actSchema, await readBody(request));
        registry.count(owner);
        const outcome = await session.act(body);
        const result = outcome.failure?.kind ?? "ok";
        log(`${session.id.slice(0, 8)} ${body.action.do} ${outcome.milliseconds} ms ${result}`);
        return outcome;
      }
      case "GET sessions/:id/files/:name":
        return session.files(name);
      case "GET sessions/:id/page/:name": {
        const [file, page] = [one, two].map((part) => (/^\d{1,9}$/.test(part ?? "") ? Number(part) : -1)) as [
          number,
          number,
        ];
        if (Math.min(file, page) < 0) throw new Problem("bad-request", "Name a file and a page.");
        return session.page(name, file, page);
      }
      case "GET sessions/:id/indexes/:name":
        return session.indexes(name);
      case "GET sessions/:id/index/:name":
        // A key stands behind "=", so that no key can look like a part of the path.
        return session.index(name, one ?? "", two?.startsWith("=") ? two.slice(1) : null);
      case "GET sessions/:id/structure/:name":
        return session.structure(name);
      case "GET sessions/:id/graph/:name":
        return session.graph(name);
      case "POST sessions/:id/databases": {
        const body = parse(databaseSchema, await readBody(request));
        return session.createDatabase(body.round, body.name);
      }
      case "DELETE sessions/:id/databases/:name": {
        const body = parse(roundSchema, await readBody(request));
        return session.dropDatabase(body.round, name);
      }
      case "DELETE sessions/:id":
        await registry.end(session);
        return {};
      default:
        throw new Problem("bad-request", "Unknown request.");
    }
  }

  return createServer((request, response) => {
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
      response.end(JSON.stringify(body));
    };
    answer(request).then(
      (body) => send(200, body),
      (error: unknown) => {
        if (error instanceof Problem) {
          const body: ProblemBody = { problem: error.problem, message: error.message };
          send(error.status, body);
          return;
        }
        log(`failed: ${(error as Error).message}`);
        send(500, {
          problem: "failed",
          message: "The database could not do this. Start it again.",
        } satisfies ProblemBody);
      },
    );
  });
}
