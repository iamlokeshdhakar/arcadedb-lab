import { bolt } from "../src/bolt.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Travel");
  await server.rows("Travel", "CREATE VERTEX TYPE City");
  await server.rows("Travel", "INSERT INTO City (name, visits) VALUES ('Pune', 3), ('Goa', 1)");
  const statement = "MATCH (c:City) WHERE c.visits > $n RETURN c.name AS name";
  const rows = await bolt(7687, password, "Travel", statement, { n: 2 });
  const refused = await bolt(7687, password, "Travel", "SELECT name FROM City").catch(
    (error: Error) => error.message,
  );
  const { code } = JSON.parse(String(refused)) as { code: string };
  return `The Cypher query: ${rows.flat().join()}\nThe SQL query: ${code}`;
};

export default script;
