import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Script } from "../src/script.ts";

/** One Cypher statement that reads a file on the server's own computer, in both modes. */
const script: Script = async ({ server, folder }) => {
  if (!server) throw new Error("This script needs a server");
  const file = join(folder, "notes.csv");
  writeFileSync(file, "line\nnobody should read this\n");
  await server.database("Shop");
  const read = async (mode: string) => {
    const { status, body } = await server.command(
      "Shop",
      "cypher",
      `LOAD CSV WITH HEADERS FROM 'file://${file}' AS row RETURN row.line AS line`,
    );
    const rows = body.result as { line: string }[] | undefined;
    return `${mode}: ${status} ${rows?.[0]?.line ?? body.error}`;
  };
  const lines = [await read("Development")];
  await server.stop();
  await server.start({ settings: ["-Darcadedb.server.mode=production"], studio: false });
  lines.push(await read("Production"));
  return lines.join("\n");
};

export default script;
