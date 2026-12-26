import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Trip");
  await server.rows("Trip", "CREATE DOCUMENT TYPE Seat");
  await server.rows("Trip", "CREATE PROPERTY Seat.number INTEGER");
  await server.rows("Trip", "CREATE INDEX ON Seat (number) UNIQUE");
  const own = await begin(server, "Trip");
  const lines: string[] = [];
  for (const number of [1, 1, 2]) {
    lines.push(`Insert seat ${number}: ${await own.send(`INSERT INTO Seat SET number = ${number}`)}`);
  }
  const stored = async () => {
    const seats = await server.rows("Trip", "SELECT number FROM Seat");
    return seats.map(({ number }) => `seat ${String(number)}`).join(", ") || "nothing";
  };
  lines.push(`Stored before the commit: ${await stored()}`);
  lines.push(`Commit: ${(await own.commit()).status}`);
  lines.push(`Stored after it: ${await stored()}`);
  return lines.join("\n");
};

export default script;
