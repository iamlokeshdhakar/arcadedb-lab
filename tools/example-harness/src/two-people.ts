import type { LabServer } from "./server.ts";
import { begin } from "./transaction.ts";

/** One booking and a way to work on it in a transaction of its own, for the scripts with two people. */
export async function oneBooking(server: LabServer, database: string) {
  await server.database(database);
  await server.rows(database, "CREATE DOCUMENT TYPE Booking");
  await server.rows(database, "INSERT INTO Booking SET seat = 1");
  return {
    begin: (isolationLevel?: "REPEATABLE_READ") => begin(server, database, isolationLevel),
    seat: async () => (await server.rows(database, "SELECT seat FROM Booking"))[0]?.seat as number,
  };
}
