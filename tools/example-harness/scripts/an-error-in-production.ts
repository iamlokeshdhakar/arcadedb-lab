import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  const ask = async (mode: string) => {
    const { body } = await server.command("Shop", "sql", "SELECT FROM Nobody");
    return `${mode}: ${body.error}. ${body.detail ?? "No detail"}`;
  };
  const lines = [await ask("Development")];
  await server.stop();
  await server.start({ settings: ["-Darcadedb.server.mode=production"], studio: false });
  lines.push(await ask("Production"));
  return lines.join("\n");
};

export default script;
