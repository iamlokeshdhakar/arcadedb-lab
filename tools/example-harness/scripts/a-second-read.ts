import type { Script } from "../src/script.ts";
import { oneBooking } from "../src/two-people.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const lines: string[] = [];
  for (const [name, level] of [["READ_COMMITTED"], ["REPEATABLE_READ", "REPEATABLE_READ"]] as const) {
    const booking = await oneBooking(server, level ? "Strict" : "Normal");
    const asha = await booking.begin(level);
    const read = async () => String((await asha.run("SELECT seat FROM Booking"))[0]?.seat);
    const first = await read();
    await server.rows(level ? "Strict" : "Normal", "UPDATE Booking SET seat = 2");
    const second = await read();
    await asha.rollback();
    lines.push(`${name}: seat ${first}, then seat ${second}`);
  }
  return lines.join("\n");
};

export default script;
