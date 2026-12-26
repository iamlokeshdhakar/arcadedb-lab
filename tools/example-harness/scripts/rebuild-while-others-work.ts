import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Rebuild");
  for (const statement of [
    "CREATE DOCUMENT TYPE Reading",
    "CREATE PROPERTY Reading.n INTEGER",
    "CREATE INDEX ON Reading (n) NOTUNIQUE",
    "CREATE DOCUMENT TYPE Note",
  ]) {
    await server.rows("Rebuild", statement);
  }
  for (let from = 0; from < 400_000; from += 20_000) {
    await server.rows(
      "Rebuild",
      `BEGIN; LET $i = ${from}; WHILE ($i < ${from + 20_000}) { INSERT INTO Reading SET n = ($i * 7919) % 1000003; LET $i = $i + 1; } COMMIT;`,
      "sqlscript",
    );
  }
  let running = true;
  const done = { reads: 0, notes: 0, lookups: 0 };
  const loop = async (what: keyof typeof done, statement: string) => {
    while (running) {
      await server.rows("Rebuild", statement);
      if (running) done[what]++;
    }
  };
  const rebuild = server.rows("Rebuild", "REBUILD INDEX `Reading[n]`").finally(() => (running = false));
  const others = [
    loop("reads", "SELECT count(*) FROM Note"),
    loop("notes", "INSERT INTO Note SET text = 'x'"),
    loop("lookups", "SELECT count(*) FROM Reading WHERE n = 5"),
  ];
  await rebuild;
  await Promise.all(others);
  const word = (n: number) => (n > 10 ? "went on" : "had to wait");
  return [
    `Reading another type: ${word(done.reads)}`,
    `Writing another type: ${word(done.notes)}`,
    `Searching with the index itself: ${word(done.lookups)}`,
  ].join("\n");
};

export default script;
