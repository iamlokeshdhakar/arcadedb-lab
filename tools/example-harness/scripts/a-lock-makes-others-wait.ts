import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";
import { oneBooking } from "../src/two-people.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const booking = await oneBooking(server, "Locked");
  const asha = await booking.begin();
  await asha.run("LOCK TYPE Booking");
  let committed = false;
  const change = server.command("Locked", "sql", "UPDATE Booking SET seat = seat + 1").then(({ status }) => ({
    status,
    waited: committed,
  }));
  await sleep(700);
  const seat = await booking.seat();
  await asha.run("UPDATE Booking SET seat = 10");
  committed = true;
  await asha.commit();
  const ben = await change;
  return [
    `Ben can read while Asha holds the lock: seat ${seat}`,
    `Ben’s change waited for Asha’s commit: ${ben.waited ? "yes" : "no"}. Its answer: ${ben.status}`,
    `The seat is now ${await booking.seat()}`,
  ].join("\n");
};

export default script;
