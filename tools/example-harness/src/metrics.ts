import { readFileSync } from "node:fs";
import type { LabServer } from "./server.ts";

/** How many pages the server has read from its files since the start. */
export async function pagesRead(server: LabServer) {
  const { body } = await server.request("GET", "server?mode=default");
  const metrics = body.metrics as { profiler: { pagesRead: { count: number } } };
  return metrics.profiler.pagesRead.count;
}

/** The pages that one piece of work reads from the files. */
export async function pagesFor(server: LabServer, work: () => Promise<unknown>) {
  const before = await pagesRead(server);
  await work();
  return (await pagesRead(server)) - before;
}

/** The time that the server's process has spent on the processors so far, in seconds. Linux only. */
export function processorSeconds(server: LabServer): number {
  const fields = readFileSync(`/proc/${server.pid}/stat`, "utf8").split(") ")[1]?.split(" ") ?? [];
  // Two times in hundredths of a second: in the program, and in the system on its behalf.
  return (Number(fields[11]) + Number(fields[12])) / 100;
}
