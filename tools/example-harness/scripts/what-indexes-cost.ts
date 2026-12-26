import { statSync } from "node:fs";
import { filesOf } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  const lines: string[] = [];
  for (const indexed of [[], ["name"], ["name", "city", "born"]]) {
    const database = `Cost${indexed.length}`;
    await server.database(database);
    await server.rows(database, "CREATE DOCUMENT TYPE Guest");
    await server.rows(database, "CREATE PROPERTY Guest.name STRING");
    await server.rows(database, "CREATE PROPERTY Guest.city STRING");
    await server.rows(database, "CREATE PROPERTY Guest.born INTEGER");
    for (const property of indexed)
      await server.rows(database, `CREATE INDEX ON Guest (${property}) NOTUNIQUE`);
    for (let from = 0; from < 20_000; from += 1000) {
      const rows = Array.from({ length: 1000 }, (_, i) => {
        const n = from + i;
        return `('Guest number ${(n * 7919) % 100_003}', 'City ${n % 500}', ${1930 + (n % 80)})`;
      });
      await server.rows(database, `INSERT INTO Guest (name, city, born) VALUES ${rows.join()}`);
    }
    const size = (ends: string) =>
      filesOf(server.home, database)
        .filter(({ name }) => name.endsWith(ends))
        .reduce((sum, { path }) => sum + statSync(path).size, 0);
    const megabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
    const log = megabytes(size(".wal"));
    await server.stop();
    await server.start();
    lines.push(
      `${indexed.length} indexes: records ${megabytes(size(".bucket"))} MB, indexes ${megabytes(size("idx"))} MB, written to the log ${log} MB`,
    );
  }
  return lines.join("\n");
};

export default script;
