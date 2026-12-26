import type { Script } from "../src/script.ts";

const key = "arcadedb.typeDefaultBuckets";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  await server.database("Blog");
  const value = async (database: string) => {
    const [row] = await server.rows(database, "SELECT settings FROM schema:database");
    const settings = row?.settings as { key: string; value: unknown }[];
    return String(settings.find((setting) => setting.key === key)?.value);
  };
  const line = async (when: string) => `${when}: Shop ${await value("Shop")}, Blog ${await value("Blog")}`;
  const lines = [await line("As installed")];
  await server.rows("Shop", `ALTER DATABASE \`${key}\` 4`);
  lines.push(await line("After ALTER DATABASE in Shop"));
  await server.stop();
  await server.start({ settings: [`-D${key}=2`] });
  lines.push(await line("Server started with the value 2"));
  await server.stop();
  await server.start();
  lines.push(await line("Server started without it"));
  return lines.join("\n");
};

export default script;
