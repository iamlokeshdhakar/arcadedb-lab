import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Later");
  await server.rows("Later", "CREATE DOCUMENT TYPE Booking");
  const { status } = await server.request("POST", "command/Later", {
    language: "sql",
    command: "INSERT INTO Booking SET seat = 1",
    awaitResponse: false,
  });
  const stored = async () => {
    const [row] = await server.rows("Later", "SELECT count(*) AS n FROM Booking");
    return String(row?.n);
  };
  await sleep(5000);
  const before = await stored();
  await server.crash();
  await server.start();
  return [
    `The answer: ${status}`,
    `Stored bookings after 5 seconds: ${before}`,
    `Stored bookings after the server was killed and started again: ${await stored()}`,
  ].join("\n");
};

export default script;
