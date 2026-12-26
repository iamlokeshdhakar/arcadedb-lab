import { columns } from "../src/load.ts";
import type { Script } from "../src/script.ts";

type Metrics = Record<"ramHeapMax" | "cacheMax" | "queryHeapBudget", { space: number }>;

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  const rows = [["Heap", "Page cache, at most", "Queries, at most"]];
  for (const heap of ["1G", "2G"]) {
    await server.stop();
    await server.start({ env: { ARCADEDB_OPTS_MEMORY: `-Xmx${heap}` } });
    await server.rows("Shop", "SELECT 1");
    const { body } = await server.request("GET", "server?mode=default");
    const { profiler } = body.metrics as { profiler: Metrics };
    const megabytes = (name: keyof Metrics) => `${Math.round(profiler[name].space / 2 ** 20)} MB`;
    rows.push([megabytes("ramHeapMax"), megabytes("cacheMax"), megabytes("queryHeapBudget")]);
  }
  return columns(rows);
};

export default script;
