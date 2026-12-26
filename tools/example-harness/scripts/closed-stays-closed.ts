import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  const say = (command: string) => server.request("POST", "server", { command });
  const ask = async (when: string) => {
    const { status, body } = await server.request("POST", "query/Shop", {
      language: "sql",
      command: "SELECT 1",
    });
    return `${when}: ${status}${body.error ? ` ${body.error}` : ""}`;
  };
  const lines: string[] = [];
  await say("close database Shop");
  lines.push(await ask("After close database"));
  await say("open database Shop");
  lines.push(await ask("After open database"));
  await say("close database Shop");
  await server.stop();
  await server.start();
  lines.push(await ask("Closed, then the server restarted"));
  return lines.join("\n");
};

export default script;
