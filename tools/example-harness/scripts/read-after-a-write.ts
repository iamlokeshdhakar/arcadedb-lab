import { type Node, withCluster } from "../src/cluster.ts";
import { columns, round } from "../src/load.ts";
import type { Script } from "../src/script.ts";

/** Writes a record to the leader, and asks for the same record at once. */
const script: Script = (context) =>
  withCluster(context, async (cluster) => {
    const [leader, follower] = await cluster.sorted();
    if (!follower) throw new Error("A follower is needed");
    await leader.sql("CREATE PROPERTY Purchase.nr INTEGER");
    await leader.sql("CREATE INDEX ON Purchase (nr) UNIQUE");
    const consistency = (level: string) => ({ "X-ArcadeDB-Read-Consistency": level });
    let nr = 0;
    const measure = async (
      name: string,
      tries: number,
      node: Node,
      headers: (index: string) => HeadersInit,
    ) => {
      const times: number[] = [];
      let missing = 0;
      for (let i = 0; i < tries; i++) {
        const written = await leader.sql(`INSERT INTO Purchase SET nr = ${++nr}`);
        const index = written.headers.get("x-arcadedb-commit-index") ?? "";
        const start = performance.now();
        const { body } = await node.sql(`SELECT nr FROM Purchase WHERE nr = ${nr}`, {
          headers: headers(index) as Record<string, string>,
        });
        times.push(performance.now() - start);
        if ((body.result as unknown[]).length === 0) missing++;
      }
      const typical = times.sort((a, b) => a - b)[Math.floor(tries / 2)] ?? 0;
      return [name, `${missing} of ${tries}`, `${round(typical)} ms`];
    };
    const bookmark = (index: string) => ({ "X-ArcadeDB-Read-After": index });
    // The first requests are slower, because the program has only just started.
    await measure("", 100, follower, bookmark);
    return columns([
      ["Ask for it", "Not there", "Typical time"],
      await measure("a follower", 500, follower, () => ({})),
      await measure("a follower, with the bookmark", 500, follower, bookmark),
      await measure("a follower, linearizable", 8, follower, () => consistency("linearizable")),
      await measure("the leader", 500, leader, () => ({})),
      await measure("the leader, linearizable", 500, leader, () => consistency("linearizable")),
    ]);
  });

export default script;
