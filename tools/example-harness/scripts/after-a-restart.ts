import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const goodbye = await server.stop();
  if (!goodbye.includes("ArcadeDB Server is down")) throw new Error(`It did not stop in order:\n${goodbye}`);
  await server.start();
  const rows = await server.rows("Travel", "SELECT name, visits FROM City ORDER BY visits DESC");
  return rows.map(({ name, visits }) => `${String(name)} ${String(visits)}`).join(", ");
};

export default script;
