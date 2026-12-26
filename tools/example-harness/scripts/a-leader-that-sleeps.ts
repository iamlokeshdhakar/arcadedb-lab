import { until, withCluster } from "../src/cluster.ts";
import type { Script } from "../src/script.ts";

/** The leader is frozen, not dead. When it wakes up, the others have gone on without it. */
const script: Script = (context) =>
  withCluster(context, async (cluster) => {
    const [old, follower] = await cluster.sorted();
    if (!follower) throw new Error("A follower is needed");
    const lines: string[] = [];
    old.freeze();
    await until("another leader", async () => {
      const { leaderId } = await follower.state();
      return leaderId !== null && leaderId !== old.id;
    });
    await until("a write", async () => {
      const { status } = await follower.sql("INSERT INTO Purchase SET product = 'Lamp'", { seconds: 5 });
      return status === 200;
    });
    lines.push("While it sleeps: another node leads and takes writes");
    old.thaw();
    await until("the old leader follows", async () => {
      const { leaderId } = await old.state();
      return leaderId !== null && leaderId !== old.id && (await old.ready());
    });
    lines.push("Awake again: it follows the new leader");
    // Only the leader compares all nodes.
    const { body } = await (await cluster.leader()).request("POST", "cluster/verify/Shop", {});
    lines.push(`All copies compared: ${(body.result as unknown as { overallStatus: string }).overallStatus}`);
    return lines.join("\n");
  });

export default script;
