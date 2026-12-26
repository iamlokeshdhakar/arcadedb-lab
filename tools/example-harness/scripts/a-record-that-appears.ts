import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const lines: string[] = [];
  for (const buckets of [1, 2]) {
    const database = `Buckets${buckets}`;
    await server.database(database);
    await server.rows(database, `CREATE DOCUMENT TYPE Booking BUCKETS ${buckets}`);
    await server.rows(database, "INSERT INTO Booking SET seat = 1");
    const asha = await begin(server, database, "REPEATABLE_READ");
    const read = async () => (await asha.run("SELECT seat FROM Booking WHERE seat > 0")).length;
    const first = await read();
    await server.rows(database, "INSERT INTO Booking SET seat = 2");
    const second = await read();
    await asha.rollback();
    lines.push(`${buckets === 1 ? "One bucket" : "Two buckets"}: ${first} booking, then ${second}`);
  }
  return lines.join("\n");
};

export default script;
