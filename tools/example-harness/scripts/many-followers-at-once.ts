import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Rush");
  await server.rows("Rush", "CREATE VERTEX TYPE Person");
  await server.rows("Rush", "CREATE EDGE TYPE Follows");
  const [hub] = await server.rows("Rush", "CREATE VERTEX Person SET name = 'Star'");
  const answers = new Map<number, number>();
  const client = async () => {
    for (let i = 0; i < 50; i++) {
      const { status } = await server.request("POST", "command/Rush", {
        language: "sqlscript",
        command: `BEGIN; LET $p = CREATE VERTEX Person SET name = 'x'; CREATE EDGE Follows FROM $p TO ${String(hub?.["@rid"])}; COMMIT;`,
        retries: 1,
      });
      answers.set(status, (answers.get(status) ?? 0) + 1);
    }
  };
  await Promise.all(Array.from({ length: 16 }, client));
  const [row] = await server.rows("Rush", "SELECT in('Follows').size() AS n FROM Person WHERE name = 'Star'");
  const counts = [...answers].map(([status, n]) => `${n} times ${status}`).join(", ");
  return `Answers without a second try: ${counts}\nFollowers: ${String(row?.n)}`;
};

export default script;
