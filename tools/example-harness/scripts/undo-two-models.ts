import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Travel");
  await server.rows("Travel", "CREATE DOCUMENT TYPE Receipt");
  await server.rows("Travel", "CREATE VERTEX TYPE City");
  const transaction = await begin(server, "Travel");
  await transaction.run("INSERT INTO Receipt SET hotel = 'Taj', nights = 2");
  await transaction.run("CREATE VERTEX City SET name = 'Agra'");
  const count = async (type: string, run: (statement: string) => Promise<Record<string, unknown>[]>) =>
    (await run(`SELECT count(*) AS n FROM ${type}`))[0]?.n as number;
  const inside = [await count("Receipt", transaction.run), await count("City", transaction.run)];
  await transaction.rollback();
  const outside = (statement: string) => server.rows("Travel", statement);
  const after = [await count("Receipt", outside), await count("City", outside)];
  return `Inside: ${inside[0]} receipt, ${inside[1]} city\nAfter the rollback: ${after[0]} receipts, ${after[1]} cities`;
};

export default script;
