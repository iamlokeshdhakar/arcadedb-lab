import type { Script } from "../src/script.ts";

/** A unique number for each order, brought in when there are doubles already. */
const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Shop");
  const send = (command: string) => server.command("Shop", "sql", command);
  await send("CREATE DOCUMENT TYPE Purchase");
  await send("CREATE PROPERTY Purchase.cart STRING");
  await send("INSERT INTO Purchase (cart) VALUES ('c-16'), ('c-17'), ('c-17'), ('c-18')");
  const index = () => send("CREATE INDEX ON Purchase (cart) UNIQUE");
  const lines = [`The index, with a double: ${(await index()).status}`];
  await send("DELETE FROM Purchase WHERE cart = 'c-17' LIMIT 1");
  lines.push(`The index, after tidying up: ${(await index()).status}`);
  const again = await send("INSERT INTO Purchase SET cart = 'c-17'");
  lines.push(`The same order once more: ${again.status} ${again.body.exception?.split(".").at(-1)}`);
  const [count] = await server.rows("Shop", "SELECT count(*) AS n FROM Purchase WHERE cart = 'c-17'");
  return [...lines, `Orders for c-17: ${String(count?.n)}`].join("\n");
};

export default script;
