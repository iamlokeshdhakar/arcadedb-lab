import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Counter");
  await server.rows("Counter", "CREATE DOCUMENT TYPE Visit");
  await server.rows("Counter", "INSERT INTO Visit SET n = 0");
  let again = 0;
  const addOne = async () => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const own = await begin(server, "Counter", "REPEATABLE_READ");
      const [visit] = await own.run("SELECT n FROM Visit");
      await own.run(`UPDATE Visit SET n = ${Number(visit?.n) + 1}`);
      const { status } = await own.commit();
      if (status === 204) return;
      if (status !== 503) throw new Error(`The commit answered ${status}`);
      again++;
      await sleep(Math.random() * Math.min(200, 5 * 2 ** attempt));
    }
    throw new Error("Gave up");
  };
  const client = async () => {
    for (let i = 0; i < 25; i++) await addOne();
  };
  await Promise.all(Array.from({ length: 4 }, client));
  const [visit] = await server.rows("Counter", "SELECT n FROM Visit");
  return `Started again after a 503: ${again} times\nThe counter: ${String(visit?.n)}`;
};

export default script;
