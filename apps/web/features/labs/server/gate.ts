import "server-only";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import type { ProblemBody, RunnerProblem } from "@lab/lab-schema";
import { addressFile } from "@lab/lab-schema/node";
import { mayPass } from "./guard";

const cookie = "lab_learner";
const bodyLimit = 64_000;

function refuse(status: number, problem: RunnerProblem, message: string) {
  return Response.json({ problem, message } satisfies ProblemBody, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

/** Where the runner is. Read for each request, so that it can start and stop while the app runs. */
function runner(): { url: string; token: string } | null {
  try {
    return JSON.parse(readFileSync(/* turbopackIgnore: true */ addressFile, "utf8")) as {
      url: string;
      token: string;
    };
  } catch {
    return null;
  }
}

const missing = () => refuse(503, "runner-missing", "The lab runner isn’t running on this computer.");

/**
 * The only way from a page to the lab runner. It checks where a request comes from, its form and its
 * size, and adds the token that the browser never sees.
 */
export async function gate(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const problem = mayPass(request.method, path, request.headers);
  if (problem) return refuse(403, "bad-request", problem);

  const known = /(?:^|;\s*)lab_learner=([A-Za-z0-9_-]{43})(?:;|$)/.exec(
    request.headers.get("cookie") ?? "",
  )?.[1];
  const starts = request.method === "POST" && path.length === 1;
  if (!known && !starts && path[0] !== "health") {
    if (path.length === 1) return Response.json([]);
    return refuse(404, "session-over", "This session has ended.");
  }
  const learner = known ?? randomBytes(32).toString("base64url");
  const body = request.method === "GET" ? null : await request.text();
  if (body && body.length > bodyLimit) return refuse(400, "bad-request", "The request is too large.");

  const address = runner();
  if (!address) return missing();
  const answer = await fetch(`${address.url}/${path.map(encodeURIComponent).join("/")}`, {
    method: request.method,
    headers: {
      authorization: `Bearer ${address.token}`,
      "x-lab-learner": learner,
      ...(body && { "content-type": "application/json" }),
    },
    body: body || null,
    cache: "no-store",
    signal: AbortSignal.timeout(100_000),
  }).catch(() => null);
  if (!answer) return missing();

  const headers = new Headers({ "content-type": "application/json", "cache-control": "no-store" });
  if (!known && starts) {
    headers.set(
      "set-cookie",
      `${cookie}=${learner}; Path=/api/labs; HttpOnly; SameSite=Strict; Max-Age=86400`,
    );
  }
  return new Response(await answer.text(), { status: answer.status, headers });
}
