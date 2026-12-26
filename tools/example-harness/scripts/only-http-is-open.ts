import { answers } from "../src/ports.ts";
import type { Script } from "../src/script.ts";

/** HTTP, PostgreSQL, Bolt, Redis and MongoDB. */
const ports = [2480, 5432, 7687, 6379, 27017];

async function open(): Promise<string> {
  const found: number[] = [];
  for (const port of ports) if (await answers(port)) found.push(port);
  return found.join(", ");
}

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const usual = await open();
  await server.stop();
  if ((await open()) !== "") throw new Error("Something else answers on one of the ports");
  await server.start({
    settings: [
      "-Darcadedb.server.plugins=Postgres:com.arcadedb.postgres.PostgresProtocolPlugin",
      "-Darcadedb.postgres.host=127.0.0.1",
    ],
  });
  return `Default: ${usual}\nWith the PostgreSQL plugin: ${await open()}`;
};

export default script;
