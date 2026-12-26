import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const pune = "POLYGON((73 18, 74 18, 74 19, 73 19, 73 18))";

/** One question for each model. Each one goes through the index of its model where there is one. */
const questions = {
  Document: "SELECT count(*) AS n FROM Note",
  Vertex: "SELECT count(*) AS n FROM City",
  "Full-text": "SELECT count(*) AS n FROM Review WHERE SEARCH_INDEX('Review[text]', 'quiet') = true",
  Vector: "SELECT count(*) AS n FROM (SELECT expand(vector.neighbors('Photo[features]', [1.0, 0.0], 5)))",
  Place: `SELECT count(*) AS n FROM Place WHERE geo.within(coords, geo.geomFromText('${pune}')) = true`,
  "Time series": "SELECT count(*) AS n FROM Weather",
};

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const database = "Models";
  await server.database(database);
  for (const statement of [
    "CREATE DOCUMENT TYPE Note",
    "CREATE VERTEX TYPE City",
    "CREATE DOCUMENT TYPE Review",
    "CREATE PROPERTY Review.text STRING",
    "CREATE INDEX ON Review (text) FULL_TEXT",
    "CREATE DOCUMENT TYPE Photo",
    "CREATE PROPERTY Photo.features ARRAY_OF_FLOATS",
    "CREATE INDEX ON Photo (features) LSM_VECTOR METADATA { dimensions: 2, similarity: 'COSINE' }",
    "CREATE DOCUMENT TYPE Place",
    "CREATE PROPERTY Place.coords STRING",
    "CREATE INDEX ON Place (coords) GEOSPATIAL",
    "CREATE TIMESERIES TYPE Weather TIMESTAMP ts TAGS (city STRING) FIELDS (celsius DOUBLE)",
  ]) {
    await server.rows(database, statement);
  }

  const transaction = await begin(server, database);
  const outside = (statement: string) => server.rows(database, statement);
  const ask = async (statement: string, run: typeof outside) => (await run(statement))[0]?.n as number;
  for (const statement of [
    "INSERT INTO Note SET text = 'hot'",
    "CREATE VERTEX City SET name = 'Pune'",
    "INSERT INTO Review SET text = 'A quiet beach'",
    "INSERT INTO Photo SET features = [0.9, 0.1]",
    "INSERT INTO Place SET coords = 'POINT(73.85 18.52)'",
    "INSERT INTO Weather SET ts = 1767225600000, city = 'Pune', celsius = 18.0",
  ]) {
    await transaction.run(statement);
  }
  const inside = new Map<string, number>();
  for (const [name, question] of Object.entries(questions)) {
    inside.set(name, await ask(question, transaction.run));
  }
  await transaction.rollback();
  const lines: string[] = [];
  for (const [name, question] of Object.entries(questions)) {
    lines.push(`${name}: ${inside.get(name)} inside, ${await ask(question, outside)} after the rollback`);
  }
  return lines.join("\n");
};

export default script;
