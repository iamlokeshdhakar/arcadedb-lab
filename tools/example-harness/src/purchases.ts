import type { LabServer } from "./server.ts";

/** Purchases of many customers, about 220 bytes each, for the lessons that measure. */
export async function purchases(server: LabServer, database: string, count: number, buckets = 1) {
  await server.database(database);
  const run = (sql: string) => server.rows(database, sql);
  await run(`CREATE DOCUMENT TYPE Purchase BUCKETS ${buckets}`);
  for (const property of ["nr INTEGER", "customer INTEGER", "price INTEGER", "note STRING"]) {
    await run(`CREATE PROPERTY Purchase.${property}`);
  }
  const note = "x".repeat(200);
  const size = 5000;
  for (let from = 0; from < count; from += size) {
    const rows = Array.from({ length: Math.min(size, count - from) }, (_, at) => {
      const nr = from + at;
      // A fixed rule instead of chance, so that every run has the same data.
      return `(${nr}, ${(nr * 7919) % 5000}, ${(nr * 31) % 1000}, '${note}')`;
    });
    await run(`INSERT INTO Purchase (nr, customer, price, note) VALUES ${rows.join()}`);
  }
}
