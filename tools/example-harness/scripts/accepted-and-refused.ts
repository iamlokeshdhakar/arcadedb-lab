import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Later");
  for (const statement of [
    "CREATE DOCUMENT TYPE Seat",
    "CREATE PROPERTY Seat.number INTEGER",
    "CREATE INDEX ON Seat (number) UNIQUE",
    "INSERT INTO Seat SET number = 1",
  ]) {
    await server.rows("Later", statement);
  }
  const lines: string[] = [];
  for (const [what, command, error] of [
    ["Unknown type", "INSERT INTO NoSuchType SET number = 1", "NoSuchType"],
    ["Duplicate", "INSERT INTO Seat SET number = 1", "DuplicatedKeyException"],
  ] as const) {
    const before = server.output.length;
    const { status } = await server.request("POST", "command/Later", {
      language: "sql",
      command,
      awaitResponse: false,
    });
    await sleep(2000);
    const log = server.output.slice(before);
    const says = log.includes(error)
      ? "names the error"
      : /completed/.test(log)
        ? "says completed"
        : "says nothing";
    lines.push(`${what}: ${status}, the log ${says}`);
  }
  return lines.join("\n");
};

export default script;
