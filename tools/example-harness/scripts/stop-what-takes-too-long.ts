import type { Script } from "../src/script.ts";

/** One query that would run for a very long time, with a limit on the database. */
const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  await server.rows("Shop", "ALTER DATABASE `arcadedb.command.timeout` 2000");
  const start = performance.now();
  const { status, body } = await server.command(
    "Shop",
    "cypher",
    "UNWIND range(1, 100000) AS a UNWIND range(1, 100000) AS b WITH a, b WHERE a + b = 3 RETURN count(*) AS n",
  );
  const seconds = ((performance.now() - start) / 1000).toFixed(0);
  return `After ${seconds} seconds: ${status} ${body.exception?.split(".").at(-1)}`;
};

export default script;
