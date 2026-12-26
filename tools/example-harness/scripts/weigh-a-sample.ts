import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { columns } from "../src/load.ts";
import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";

const count = 100_000;

/** How much room a sample needs on the disk. */
const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const size = (path: string): number =>
    readdirSync(path, { withFileTypes: true }).reduce(
      (sum, entry) =>
        sum + (entry.isDirectory() ? size(join(path, entry.name)) : statSync(join(path, entry.name)).size),
      0,
    );
  const rows = [["", "On the disk", "Per purchase"]];
  const weigh = async (what: string) => {
    // A closed database has written everything into its files.
    await server.request("POST", "server", { command: "close database Shop" });
    const bytes = size(join(server.home, "databases/Shop"));
    rows.push([what, `${(bytes / 1e6).toFixed(0)} MB`, `${Math.round(bytes / count)} bytes`]);
    await server.request("POST", "server", { command: "open database Shop" });
  };
  await purchases(server, "Shop", count);
  await weigh("The purchases");
  await server.rows("Shop", "CREATE INDEX ON Purchase (nr) UNIQUE");
  await server.rows("Shop", "CREATE INDEX ON Purchase (customer) NOTUNIQUE");
  await weigh("With two indexes");
  return columns(rows);
};

export default script;
