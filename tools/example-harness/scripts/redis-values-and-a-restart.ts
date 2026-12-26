import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Travel");
  const get = async () => (await server.rows("Travel", "GET greeting", "redis"))[0]?.value ?? "nothing";
  await server.rows("Travel", "SET greeting v", "redis");
  const before = await get();
  await server.stop();
  await server.start();
  return `Before the restart: ${String(before)}\nAfter the restart: ${String(await get())}`;
};

export default script;
