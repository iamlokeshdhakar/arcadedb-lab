import { pagesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Page");
  await server.rows("Page", "CREATE DOCUMENT TYPE City");
  for (const name of ["Goa", "Pune", "Leh"])
    await server.rows("Page", `INSERT INTO City SET name = '${name}'`);
  await server.rows("Page", "DELETE FROM City WHERE name = 'Pune'");
  await server.stop();
  return pagesOf(server.home, "Page", "City_0")
    .flatMap(({ number, version, slots }) => [
      `Page ${number}, version ${version}`,
      ...slots.map(({ at, size, bytes }, place) =>
        at === 0
          ? `  place ${place}: free`
          : `  place ${place}: byte ${at}, ${size} bytes, ${bytes
              .toString("latin1")
              .replace(/[^ -~]+/g, " ")
              .trim()}`,
      ),
    ])
    .join("\n");
};

export default script;
