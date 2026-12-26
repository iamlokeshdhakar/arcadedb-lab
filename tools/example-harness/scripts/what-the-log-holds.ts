import { filesOf, logOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Log");
  await server.rows("Log", "CREATE DOCUMENT TYPE City");
  // A normal stop empties the log, so that it holds only what follows.
  await server.stop();
  await server.start();
  const statements = [
    "INSERT INTO City SET name = 'Goa'",
    "INSERT INTO City SET name = 'Pune'",
    "UPDATE City SET name = 'Leh' WHERE name = 'Goa'",
    "SELECT FROM City",
    "DELETE FROM City WHERE name = 'Pune'",
  ];
  for (const statement of statements) await server.rows("Log", statement);
  const files = filesOf(server.home, "Log");
  const names = new Map(files.map(({ name }) => [Number(name.split(".")[1]), name.split(".")[0]]));
  const entries = files
    .filter(({ name }) => name.endsWith(".wal"))
    .flatMap(({ path }) => logOf(path))
    .sort((a, b) => Number(a.transaction - b.transaction));
  const lines = entries.map(({ changes }, index) => {
    const parts = changes.map(
      ({ file, page, from, to }) => `${names.get(file)} page ${page}, ${to - from + 1} bytes from ${from}`,
    );
    return `Entry ${index + 1}: ${parts.join("; ")}`;
  });
  await server.stop();
  const left = filesOf(server.home, "Log").filter(({ name }) => name.endsWith(".wal")).length;
  return [...lines, `After a normal stop: ${left} log files`].join("\n");
};

export default script;
