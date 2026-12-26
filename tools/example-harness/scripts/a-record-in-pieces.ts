import { pagesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Pieces");
  await server.rows("Pieces", "CREATE DOCUMENT TYPE Note");
  const [large] = await server.rows("Pieces", `INSERT INTO Note SET text = '${"a".repeat(150_000)}'`);
  const [small] = await server.rows("Pieces", "INSERT INTO Note SET text = 'short'");
  await server.stop();
  const kinds: Record<number, string> = { [-2]: "first piece", [-3]: "next piece" };
  return [
    `The large record is ${String(large?.["@rid"])}, the small one ${String(small?.["@rid"])}`,
    ...pagesOf(server.home, "Pieces", "Note_0").flatMap(({ number, slots }) =>
      slots.map(({ at, size, piece }, place) => {
        const what =
          at === 0 ? "free" : piece ? `${kinds[size]}, ${piece.size} bytes` : `a whole record, ${size} bytes`;
        return `Page ${number}, place ${place}: ${what}`;
      }),
    ),
  ].join("\n");
};

export default script;
