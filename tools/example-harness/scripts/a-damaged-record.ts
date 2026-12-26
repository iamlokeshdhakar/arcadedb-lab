import { closeSync, openSync, writeSync } from "node:fs";
import { filesOf, pagesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

/** Damages a throwaway database on purpose, then lets ArcadeDB look at it and repair it. */
const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Damage");
  await server.rows("Damage", "CREATE DOCUMENT TYPE City");
  for (const name of ["Goa", "Pune", "Leh", "Agra"]) {
    await server.rows("Damage", `INSERT INTO City SET name = '${name}'`);
  }
  const lines: string[] = [];
  const read = async () => {
    const rows = await server.rows("Damage", "SELECT name FROM City");
    lines.push(`SELECT name FROM City: ${rows.map(({ name }) => String(name)).join(", ")}`);
  };
  const check = async (statement: string) => {
    const [row = {}] = await server.rows("Damage", statement);
    const deleted = row.deletedRecordsAfterFix as string[];
    lines.push(
      `${statement}: ${String(row.totalErrors)} errors${deleted.length ? `, deleted ${deleted.join()}` : ""}`,
      ...(row.warnings as string[]).map((line) => `  ${line}`),
    );
  };
  await read();
  await check("CHECK DATABASE");
  await server.stop();

  const file = filesOf(server.home, "Damage").find(({ name }) => name.startsWith("City_0."));
  const leh = pagesOf(server.home, "Damage", "City_0")[0]?.slots[2];
  if (!file || !leh) throw new Error("Nothing to damage");
  const handle = openSync(file.path, "r+");
  const header = 8;
  // Pune: its entry in the list of places leads outside of the page.
  writeSync(handle, Buffer.from([0, 1, 0x11, 0x70]), 0, 4, header + 2 + 4);
  // Leh: six bytes in the record itself.
  writeSync(handle, Buffer.alloc(6, 0xff), 0, 6, header + leh.at + 2);
  closeSync(handle);
  lines.push("Now the file is damaged.");

  await server.start();
  await read();
  await check("CHECK DATABASE");
  await check("CHECK DATABASE FIX");
  await check("CHECK DATABASE");
  await read();
  return lines.join("\n");
};

export default script;
