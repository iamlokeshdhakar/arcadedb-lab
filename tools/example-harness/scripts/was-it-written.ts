import { until, withCluster } from "../src/cluster.ts";
import type { Script } from "../src/script.ts";

/** Two writes that don't get a 200. Afterwards the script looks for what became of them. */
const script: Script = (context) =>
  withCluster(context, async (cluster) => {
    const [leader, ...followers] = await cluster.sorted();
    const lines: string[] = [];
    // The name of a property is stored in a commit of its own, so the first record brings it before the crash.
    await leader.sql("INSERT INTO Purchase SET product = 'Table'");
    for (const node of followers) node.crash();
    for (const product of ["Lamp", "Chair"]) {
      // By the second write, the leader has noticed that nobody answers, and has given up leading.
      if (product === "Chair") await until("no leader", async () => (await leader.state()).leaderId === null);
      const { status, body } = await leader.sql(`INSERT INTO Purchase SET product = '${product}'`);
      lines.push(`${product}: ${status} ${body.exception?.split(".").at(-1)}`);
    }
    for (const node of followers) await node.gone();
    for (const node of followers) await node.start(cluster.list);
    await until("all nodes are ready", async () =>
      (await Promise.all(cluster.nodes.map((node) => node.ready()))).every(Boolean),
    );
    const { body } = await leader.sql("SELECT product FROM Purchase", {
      headers: { "X-ArcadeDB-Read-Consistency": "linearizable" },
    });
    const found = (body.result as { product: string }[]).map(({ product }) => product);
    lines.push(`In the database, after the others are back: ${found.join(", ")}`);
    return lines.join("\n");
  });

export default script;
