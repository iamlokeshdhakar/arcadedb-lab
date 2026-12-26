import type { Script } from "../src/script.ts";
import { onCall } from "../src/on-call.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const lines: string[] = [];
  for (const [name, level] of [["READ_COMMITTED"], ["REPEATABLE_READ", "REPEATABLE_READ"]] as const) {
    const ward = await onCall(server, level ? "Strict" : "Normal");
    const asha = await ward.begin(level);
    const ben = await ward.begin(level);
    const counts = [await ward.count(asha), await ward.count(ben)];
    await asha.run("UPDATE Doctor SET onCall = false WHERE name = 'Asha'");
    await ben.run("UPDATE Doctor SET onCall = false WHERE name = 'Ben'");
    const answers = [(await asha.commit()).status, (await ben.commit()).status];
    lines.push(
      `${name}: they counted ${counts.join(" and ")}, their commits answered ${answers.join(" and ")}, on call now: ${await ward.left()}`,
    );
  }
  return lines.join("\n");
};

export default script;
