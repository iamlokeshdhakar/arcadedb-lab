import { onCall } from "../src/on-call.ts";
import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const ward = await onCall(server, "Locked");
  const lines: string[] = [];
  const leave = async (name: string, pause: number) => {
    const own = await ward.begin();
    await own.run("LOCK TYPE Doctor");
    const doctors = await ward.count(own);
    if (doctors > 1) await own.run(`UPDATE Doctor SET onCall = false WHERE name = '${name}'`);
    await sleep(pause);
    const { status } = await own.commit();
    lines.push(`${name} counts ${doctors} and ${doctors > 1 ? "leaves" : "stays"}. Commit: ${status}`);
  };
  const asha = leave("Asha", 1000);
  await sleep(300);
  // Ben's lock waits until Asha has committed.
  await Promise.all([asha, leave("Ben", 0)]);
  return [...lines, `On call now: ${await ward.left()}`].join("\n");
};

export default script;
