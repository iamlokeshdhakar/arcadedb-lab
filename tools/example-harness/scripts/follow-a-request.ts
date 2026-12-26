import type { Script } from "../src/script.ts";

/** The number of a failed request leads to its line in the log. Needs a server with arcadedb.server.logFormat=json. */
const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const { status, headers } = await server.request("POST", "query/Nowhere", {
    language: "sql",
    command: "SELECT 1",
  });
  const id = headers.get("x-request-id") ?? "";
  const line = server.output.split("\n").find((text) => text.includes(`"requestId":"${id}"`));
  const { level, message } = JSON.parse(line ?? "{}") as { level?: string; message?: string };
  return `The answer: ${status}, X-Request-Id: ${id}\nIn the log:  ${level} ${message}`;
};

export default script;
