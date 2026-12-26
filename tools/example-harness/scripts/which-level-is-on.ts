import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Level");
  const level = async () => {
    const [row] = await server.rows("Level", "SELECT settings FROM schema:database");
    const settings = row?.settings as { key: string; value: unknown }[];
    return String(settings.find(({ key }) => key === "arcadedb.txWalFlush")?.value);
  };
  const lines = [`As installed: ${await level()}`];
  await server.stop();
  await server.start({ settings: ["-Darcadedb.server.mode=production"], studio: false });
  lines.push(`In production mode: ${await level()}`);
  await server.stop();
  await server.start();
  await server.rows("Level", "ALTER DATABASE `arcadedb.txWalFlush` 1");
  lines.push(`After ALTER DATABASE: ${await level()}`);
  await server.stop();
  await server.start();
  lines.push(`After a restart: ${await level()}`);
  return lines.join("\n");
};

export default script;
