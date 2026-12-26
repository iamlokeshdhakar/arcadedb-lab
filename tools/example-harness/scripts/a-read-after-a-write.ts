import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Page");
  await server.rows("Page", "CREATE DOCUMENT TYPE Seat");
  await server.rows("Page", "INSERT INTO Seat (name, price) VALUES ('window', 10), ('aisle', 10)");
  const asha = await begin(server, "Page");
  await asha.run("UPDATE Seat SET price = 12 WHERE name = 'window'");
  await server.rows("Page", "UPDATE Seat SET price = 99 WHERE name = 'aisle'");
  const [aisle] = await asha.run("SELECT price FROM Seat WHERE name = 'aisle'");
  const { status } = await asha.commit();
  return `Asha reads the price ${String(aisle?.price)}\nHer commit: ${status}`;
};

export default script;
