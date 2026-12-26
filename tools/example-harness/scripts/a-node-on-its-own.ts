import { until, withCluster } from "../src/cluster.ts";
import type { Script } from "../src/script.ts";

/** The last of three nodes can still read what it has, but it can't know whether that is the newest state. */
const script: Script = (context) =>
  withCluster(context, async (cluster) => {
    const [leader, ...followers] = await cluster.sorted();
    for (const node of followers) node.crash();
    // For a moment, a leader that has just heard from the others may still answer.
    await until("no leader", async () => (await leader.state()).leaderId === null);
    const usual = await leader.sql("SELECT count(*) AS n FROM Purchase");
    const strict = await leader.sql("SELECT count(*) AS n FROM Purchase", {
      headers: { "X-ArcadeDB-Read-Consistency": "linearizable" },
    });
    return `As usual: ${usual.status}\nlinearizable: ${strict.status} ${strict.body.exception?.split(".").at(-1)}`;
  });

export default script;
