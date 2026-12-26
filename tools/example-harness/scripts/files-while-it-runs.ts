import { mask, unique } from "../src/names.ts";
import { filesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Files");
  for (const statement of [
    "CREATE DOCUMENT TYPE City",
    "CREATE PROPERTY City.name STRING",
    "CREATE INDEX ON City (name) UNIQUE",
    "CREATE VERTEX TYPE Person",
    "CREATE EDGE TYPE Knows",
    "INSERT INTO City SET name = 'Goa'",
  ]) {
    await server.rows("Files", statement);
  }
  const names = () => unique(filesOf(server.home, "Files").map(({ name }) => mask(name)));
  const running = names();
  await server.stop();
  const stopped = names();
  const only = (some: string[], others: string[]) => some.filter((name) => !others.includes(name));
  return [
    "While the server runs",
    ...running.map((name) => `  ${name}`),
    "After a normal stop",
    ...only(running, stopped).map((name) => `  gone: ${name}`),
    ...only(stopped, running).map((name) => `  new:  ${name}`),
  ].join("\n");
};

export default script;
