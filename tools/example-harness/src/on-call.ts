import type { LabServer } from "./server.ts";
import { begin } from "./transaction.ts";

type Transaction = Awaited<ReturnType<typeof begin>>;
const count = "SELECT count(*) AS doctors FROM Doctor WHERE onCall = true";

/** Two doctors on call, for the scripts about a rule that spans two records. */
export async function onCall(server: LabServer, database: string) {
  await server.database(database);
  await server.rows(database, "CREATE DOCUMENT TYPE Doctor");
  await server.rows(database, "INSERT INTO Doctor (name, onCall) VALUES ('Asha', true), ('Ben', true)");
  return {
    begin: (level?: "REPEATABLE_READ") => begin(server, database, level),
    count: async (transaction: Transaction) => (await transaction.run(count))[0]?.doctors as number,
    left: async () => (await server.rows(database, count))[0]?.doctors as number,
  };
}
