import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Page");
  await server.rows("Page", "CREATE DOCUMENT TYPE Seat");
  const rows = await server.rows("Page", "INSERT INTO Seat (name) VALUES ('window'), ('aisle')");
  const asha = await begin(server, "Page");
  const ben = await begin(server, "Page");
  await asha.run("UPDATE Seat SET guest = 'Asha' WHERE name = 'window'");
  await ben.run("UPDATE Seat SET guest = 'Ben' WHERE name = 'aisle'");
  const first = await asha.commit();
  const second = await ben.commit();
  const seats = await server.rows("Page", "SELECT name, guest FROM Seat");
  return [
    `The records are ${rows.map((row) => String(row["@rid"])).join(" and ")}, on the same page`,
    `Asha’s commit: ${first.status}. Ben’s commit: ${second.status}`,
    seats.map(({ name, guest }) => `${String(name)}: ${String(guest)}`).join(", "),
  ].join("\n");
};

export default script;
