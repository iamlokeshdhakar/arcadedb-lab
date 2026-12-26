import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await purchases(server, "Shop", 60_000);
  const ask = async (sql: string) => {
    const { status, body } = await server.request("POST", "query/Shop", {
      language: "sql",
      command: sql,
      limit: 60_000,
    });
    const rows = body.result as unknown[] | undefined;
    return `${sql}\n  ${status} ${rows ? `${rows.length} rows` : `${String(body.error)}. ${String(body.detail)}`}`;
  };
  const lines = [
    await ask("SELECT nr, note FROM Purchase ORDER BY price"),
    await ask("SELECT nr, note FROM Purchase ORDER BY price LIMIT 10"),
  ];
  return lines.join("\n");
};

export default script;
