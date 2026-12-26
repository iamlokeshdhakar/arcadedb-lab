import { type Cluster, until, withCluster } from "../src/cluster.ts";
import { columns } from "../src/load.ts";
import { sleep } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

/** Sends one numbered purchase after the other to a follower while something happens to the leader. */
async function during(cluster: Cluster, name: string, event: (cluster: Cluster) => Promise<void>) {
  const [leader, follower] = await cluster.sorted();
  if (!follower) throw new Error("A follower is needed");
  const answers = new Map<string, number>();
  let last = performance.now();
  let gap = 0;
  let over = false;
  const writer = (async () => {
    for (let i = 0; !over; i++) {
      const nr = `${name} ${i}`;
      const { status } = await follower.sql(`INSERT INTO Purchase SET nr = '${nr}'`);
      answers.set(nr, status);
      if (status === 200) {
        gap = Math.max(gap, performance.now() - last);
        last = performance.now();
      }
      await sleep(20);
    }
  })();
  await sleep(1000);
  const before = leader.id;
  await event(cluster);
  await until("another leader", async () => {
    const { leaderId } = await follower.state();
    return leaderId !== null && leaderId !== before;
  });
  const confirmed = () => [...answers.values()].filter((status) => status === 200).length;
  const now = confirmed();
  await until("new writes", () => Promise.resolve(confirmed() > now + 20));
  over = true;
  await writer;

  const { body } = await follower.sql("SELECT nr FROM Purchase", {
    headers: { "X-ArcadeDB-Read-Consistency": "linearizable" },
  });
  const stored = (body.result as { nr: string }[]).map(({ nr }) => nr);
  const count = (status: number) => [...answers.values()].filter((other) => other === status).length;
  const lost = [...answers].filter(([nr, status]) => status === 200 && !stored.includes(nr)).length;
  return [name, `${(gap / 1000).toFixed(1)} s`, String(count(504)), String(count(503)), String(lost)];
}

const script: Script = (context) =>
  withCluster(context, async (cluster) => {
    const rows = [["The leader", "Longest pause", "504", "503", "Confirmed, but lost"]];
    rows.push(
      await during(cluster, "hands over", async (all) => {
        const { status } = await (await all.leader()).request("POST", "cluster/leader", {});
        if (status !== 200) throw new Error(`The hand-over answered ${status}`);
      }),
    );
    rows.push(await during(cluster, "is killed", async (all) => (await all.leader()).crash()));
    return columns(rows);
  });

export default script;
