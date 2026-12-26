import { withCluster } from "../src/cluster.ts";
import type { Script } from "../src/script.ts";

/** With the quorum "all", one node that is missing is enough to stop every write. */
const script: Script = (context) =>
  withCluster(
    context,
    async (cluster) => {
      const [leader, second] = await cluster.sorted();
      const write = async (product: string, when: string) => {
        const { status, body } = await leader.sql(`INSERT INTO Purchase SET product = '${product}'`);
        return `${product}, ${when}: ${status} ${body.exception?.split(".").at(-1) ?? ""}`.trim();
      };
      const lines = [await write("Lamp", "3 of 3 nodes run")];
      second?.crash();
      lines.push(await write("Chair", "2 of 3 nodes run"));
      const { body } = await leader.sql("SELECT product FROM Purchase");
      const found = (body.result as { product: string }[]).map(({ product }) => product);
      return [...lines, `In the database: ${found.join(", ")}`].join("\n");
    },
    { settings: ["-Darcadedb.ha.quorum=all"] },
  );

export default script;
