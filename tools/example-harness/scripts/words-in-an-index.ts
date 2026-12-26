import { readFileSync } from "node:fs";
import { filesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Words");
  for (const statement of [
    "CREATE DOCUMENT TYPE Note",
    "CREATE PROPERTY Note.text STRING",
    `CREATE INDEX ON Note (text) FULL_TEXT METADATA { "analyzer": "org.apache.lucene.analysis.en.EnglishAnalyzer" }`,
    "CREATE DOCUMENT TYPE Place",
    "CREATE PROPERTY Place.at STRING",
    "CREATE INDEX ON Place (at) GEOSPATIAL",
    "INSERT INTO Note SET text = 'Walking to the old temples'",
    "INSERT INTO Place SET at = 'POINT(73.8553 18.5195)'",
  ]) {
    await server.rows("Words", statement);
  }
  await server.stop();
  const words = (type: string) => {
    const file = filesOf(server.home, "Words").find(({ name }) => name.startsWith(`${type}_0_`));
    if (!file) throw new Error(`No index for ${type}`);
    return readFileSync(file.path)
      .toString("latin1")
      .match(/[ -~]{3,}/g);
  };
  return `${JSON.stringify(words("Note"))}\n${JSON.stringify(words("Place"))}`;
};

export default script;
