import type { Script } from "../src/script.ts";
import { oneBooking } from "../src/two-people.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const booking = await oneBooking(server, "Two");
  const asha = await booking.begin();
  const ben = await booking.begin();
  await ben.run("UPDATE Booking SET seat = 2");
  await asha.run("UPDATE Booking SET seat = 3");
  const first = await ben.commit();
  const second = await asha.commit();
  return [
    `Ben’s commit: ${first.status}`,
    `Asha’s commit: ${second.status}, ${second.kind}`,
    `The seat is now ${await booking.seat()}`,
  ].join("\n");
};

export default script;
