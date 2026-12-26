import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  const key = "arcadedb.typeDefaultBuckets";
  const say = async (command: string) => {
    const { status, body } = await server.request("POST", "server", { command });
    return `${command}\n  ${status} ${JSON.stringify(body)}`;
  };
  const lines = [
    await say("set server setting arcadedb.typeDefaultBukets 4"),
    await say(`set server setting ${key} 4`),
  ];
  const [row] = await server.rows("Shop", "SELECT settings FROM schema:database");
  const settings = row?.settings as { key: string; value: unknown }[];
  lines.push(`In Shop: ${String(settings.find((setting) => setting.key === key)?.value)}`);
  await server.stop();
  await server.start({ settings: ["-Darcadedb.txWalFlush=9", "-Darcadedb.typeDefaultBukets=4"] });
  const warnings = server.output.split("\n").filter((text) => /WARN\w* \[GlobalConfiguration/.test(text));
  lines.push(`Started with txWalFlush=9 and the wrong name. In the log:`);
  lines.push(...warnings.map((text) => `  ${text.replace(/^.*?\[GlobalConfiguration\] /, "")}`));
  return lines.join("\n");
};

export default script;
