import { columns, round } from "../src/load.ts";
import type { Script } from "../src/script.ts";

const followers = 100_000;

/** The same question, once from the person and once from the concerts through all followers. */
const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Concerts");
  const run = (sql: string) => server.rows("Concerts", sql);
  await run("CREATE VERTEX TYPE Person");
  await run("CREATE PROPERTY Person.id INTEGER");
  await run("CREATE INDEX ON Person (id) UNIQUE");
  await run("CREATE VERTEX TYPE Artist");
  await run("CREATE PROPERTY Artist.id INTEGER");
  await run("CREATE INDEX ON Artist (id) UNIQUE");
  await run("CREATE VERTEX TYPE Concert");
  await run("CREATE EDGE TYPE FOLLOWS");
  await run("CREATE EDGE TYPE PLAYS");
  const cypher = (text: string) => server.rows("Concerts", text, "cypher");
  await cypher(
    "UNWIND range(1, 3) AS i CREATE (:Artist {id: i})-[:PLAYS]->(:Concert {city: CASE i WHEN 1 THEN 'Oslo' ELSE 'Rome' END})",
  );
  const size = 10_000;
  for (let from = 1; from <= followers; from += size) {
    // Person 1 is Mia. Everybody follows artist 1.
    await cypher(
      `MATCH (a:Artist {id: 1}) UNWIND range(${from}, ${from + size - 1}) AS i CREATE (:Person {id: i})-[:FOLLOWS]->(a)`,
    );
  }
  await cypher("MATCH (p:Person {id: 1}), (a:Artist) WHERE a.id > 1 CREATE (p)-[:FOLLOWS]->(a)");
  const fromMia = "SELECT expand(out('FOLLOWS').out('PLAYS')[city = 'Oslo']) FROM Person WHERE id = 1";
  const fromConcerts = "SELECT FROM Concert WHERE city = 'Oslo' AND in('PLAYS').in('FOLLOWS').id CONTAINS 1";
  const measure = async (name: string, sql: string) => {
    const times: number[] = [];
    let found = 0;
    for (let turn = 0; turn < 220; turn++) {
      const start = performance.now();
      found = (await run(sql)).length;
      // The first ones are slower, because the program has only just started.
      if (turn >= 200) times.push(performance.now() - start);
    }
    const typical = times.sort((a, b) => a - b)[10] ?? 0;
    return [name, String(found), `${round(typical)} ms`];
  };
  return columns([
    ["", "Concerts found", "Typical time"],
    await measure("Begin at Mia", fromMia),
    await measure("Begin at the concerts", fromConcerts),
  ]);
};

export default script;
