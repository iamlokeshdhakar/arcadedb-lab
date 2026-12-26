import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Travel");
  await server.rows(
    "Travel",
    "CREATE TIMESERIES TYPE Weather TIMESTAMP ts TAGS (city STRING) FIELDS (celsius DOUBLE)",
  );
  await server.rows("Travel", "CREATE DOCUMENT TYPE Note");

  const begin = await server.request("POST", "begin/Travel");
  const session = begin.headers.get("arcadedb-session-id");
  if (!session) throw new Error("No session id came back");
  const inside = { "arcadedb-session-id": session };
  for (const statement of [
    "INSERT INTO Weather SET ts = 1000, city = 'Pune', celsius = 30.5",
    "INSERT INTO Note SET text = 'hot'",
  ]) {
    const { status, body } = await server.command("Travel", "sql", statement, inside);
    if (status !== 200) throw new Error(`${statement}\n${JSON.stringify(body)}`);
  }
  const rollback = await server.request("POST", "rollback/Travel", undefined, inside);
  if (rollback.status !== 204) throw new Error(`The rollback answered ${rollback.status}`);

  const count = async (type: string) =>
    (await server.rows("Travel", `SELECT count(*) AS n FROM ${type}`))[0]?.n as number;
  return `Documents left: ${await count("Note")}\nSamples left: ${await count("Weather")}`;
};

export default script;
