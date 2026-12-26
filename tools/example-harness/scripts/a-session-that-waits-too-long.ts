import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Late");
  await server.rows("Late", "CREATE DOCUMENT TYPE Booking");
  const own = await begin(server, "Late");
  const insert = await own.send("INSERT INTO Booking SET seat = 1");
  await sleep(12_000);
  const { status } = await own.commit();
  const [stored] = await server.rows("Late", "SELECT count(*) AS n FROM Booking");
  return `The insert: ${insert}\nThe commit, 12 seconds later: ${status}\nStored bookings: ${String(stored?.n)}`;
};

export default script;
