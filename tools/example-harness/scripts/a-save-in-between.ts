import type { Script } from "../src/script.ts";
import { oneBooking } from "../src/two-people.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const lines: string[] = [];
  for (const [name, level] of [["Normal level"], ["REPEATABLE_READ", "REPEATABLE_READ"]] as const) {
    const booking = await oneBooking(server, level ? "Strict" : "Normal");
    const asha = await booking.begin(level);
    await asha.run("SELECT FROM Booking");
    const ben = await booking.begin(level);
    await ben.run("UPDATE Booking SET seat = 2");
    if ((await ben.commit()).status !== 204) throw new Error("Ben could not commit");
    await asha.run("UPDATE Booking SET seat = 3");
    const { status } = await asha.commit();
    lines.push(`${name}: Asha’s commit answers ${status}, and the seat is now ${await booking.seat()}`);
  }
  return lines.join("\n");
};

export default script;
