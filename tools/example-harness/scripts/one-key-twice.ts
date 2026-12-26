import type { Script } from "../src/script.ts";
import { begin } from "../src/transaction.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Keys");
  await server.rows("Keys", "CREATE DOCUMENT TYPE Guest");
  await server.rows("Keys", "CREATE PROPERTY Guest.mail STRING");
  await server.rows("Keys", "CREATE INDEX ON Guest (mail) UNIQUE");
  const asha = await begin(server, "Keys");
  const ben = await begin(server, "Keys");
  const inserts = [
    await asha.send("INSERT INTO Guest SET mail = 'team@example.com'"),
    await ben.send("INSERT INTO Guest SET mail = 'team@example.com'"),
  ];
  const first = await asha.commit();
  const second = await ben.commit();
  const [guests] = await server.rows("Keys", "SELECT count(*) AS guests FROM Guest");
  return [
    `Both inserts: ${inserts.join(" and ")}`,
    `Asha’s commit: ${first.status}`,
    `Ben’s commit: ${second.status}, ${second.kind}`,
    `Stored guests: ${String(guests?.guests)}`,
  ].join("\n");
};

export default script;
