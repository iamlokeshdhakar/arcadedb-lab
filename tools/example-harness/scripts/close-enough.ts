import type { Script } from "../src/script.ts";

/** Always the same “random” numbers, by the method called mulberry32. */
function numbers(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Close");
  for (const statement of [
    "CREATE DOCUMENT TYPE Item",
    "CREATE PROPERTY Item.v ARRAY_OF_FLOATS",
    'CREATE INDEX ON Item (v) LSM_VECTOR METADATA { dimensions: 32, similarity: "EUCLIDEAN" }',
  ]) {
    await server.rows("Close", statement);
  }
  const next = numbers(7);
  const vector = () => Array.from({ length: 32 }, () => Math.round(next() * 10_000) / 10_000);
  const all = Array.from({ length: 10_000 }, vector);
  for (let from = 0; from < all.length; from += 500) {
    const rows = all.slice(from, from + 500).map((v, i) => `(${from + i}, [${v.join()}])`);
    await server.rows("Close", `INSERT INTO Item (n, v) VALUES ${rows.join()}`);
  }
  await server.rows("Close", "REBUILD INDEX `Item[v]`");
  const questions = Array.from({ length: 50 }, vector);
  const far = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + (x - (b[i] ?? 0)) ** 2, 0);
  const nearest = questions.map(
    (q) =>
      new Set(
        all
          .map((v, n) => ({ n, far: far(v, q) }))
          .sort((a, b) => a.far - b.far)
          .slice(0, 10)
          .map(({ n }) => n),
      ),
  );
  const lines: string[] = [];
  for (const efSearch of [10, 50, 200]) {
    let found = 0;
    for (const [i, q] of questions.entries()) {
      const rows = await server.rows(
        "Close",
        `SELECT n FROM (SELECT expand(\`vector.neighbors\`('Item[v]', [${q.join()}], 10, { efSearch: ${efSearch} })))`,
      );
      found += rows.filter(({ n }) => nearest[i]?.has(Number(n))).length;
    }
    lines.push(`efSearch ${efSearch}: ${((found / 500) * 100).toFixed(1)} % of the ten nearest found`);
  }
  return lines.join("\n");
};

export default script;
