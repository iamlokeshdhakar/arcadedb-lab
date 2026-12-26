import { withCluster } from "../src/cluster.ts";
import { columns } from "../src/load.ts";
import type { Script } from "../src/script.ts";

/** Three nodes hold the same data. Two of them are killed, one after the other. */
const script: Script = (context) =>
  withCluster(context, async (cluster) => {
    const [leader, second, third] = await cluster.sorted();
    if (!second || !third) throw new Error("Three nodes are needed");
    const written = await third.sql("INSERT INTO Purchase SET product = 'Lamp'");
    const index = written.headers.get("x-arcadedb-commit-index") ?? "";
    const seen: string[] = [];
    for (const node of cluster.nodes) {
      const { body } = await node.sql("SELECT product FROM Purchase", {
        headers: { "X-ArcadeDB-Read-After": index },
      });
      seen.push((body.result as { product: string }[]).map(({ product }) => product).join());
    }
    const rows = [["Nodes that run", "Write", "Read"]];
    const ask = async (running: string) => {
      const write = await leader.sql("INSERT INTO Purchase SET product = 'Chair'");
      const read = await leader.sql("SELECT count(*) AS n FROM Purchase");
      rows.push([running, String(write.status), String(read.status)]);
    };
    await ask("3 of 3");
    second.crash();
    await ask("2 of 3");
    third.crash();
    await ask("1 of 3");
    return `Written to a follower, then read from each node: ${seen.join(", ")}\n\n${columns(rows)}`;
  });

export default script;
