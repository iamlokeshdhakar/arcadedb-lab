import { columns, round } from "../src/load.ts";
import type { Script } from "../src/script.ts";

const people = 20_000;
const friends = 5;
const friendOf = (nr: number, at: number) => (nr * 7 + at * 1009 + 1) % people;

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  const prepare = async (database: string) => {
    await server.database(database);
    await server.rows(database, "CREATE VERTEX TYPE Person");
    await server.rows(database, "CREATE PROPERTY Person.nr INTEGER");
    await server.rows(database, "CREATE INDEX ON Person (nr) UNIQUE");
    await server.rows(database, "CREATE EDGE TYPE Knows");
  };
  const timed = async (name: string, edges: number, work: () => Promise<unknown>) => {
    const start = performance.now();
    await work();
    return [name, edges.toLocaleString("en-US"), round(edges / ((performance.now() - start) / 1000))];
  };
  const count = async (database: string, wanted: number) => {
    const [row] = await server.rows(database, "SELECT count(*) AS n FROM Knows");
    if (row?.n !== wanted) throw new Error(`${database} has ${String(row?.n)} edges, not ${wanted}`);
  };
  const statement = (nr: number, at: number) =>
    `CREATE EDGE Knows FROM (SELECT FROM Person WHERE nr = ${nr}) TO (SELECT FROM Person WHERE nr = ${friendOf(nr, at)})`;
  const edges = Array.from(
    { length: people * friends },
    (_, i) => [Math.floor(i / friends), i % friends] as const,
  );
  const body = [
    ...Array.from({ length: people }, (_, nr) => ({
      "@type": "vertex",
      "@class": "Person",
      "@id": `p${nr}`,
      nr,
    })),
    ...edges.map(([nr, at]) => ({
      "@type": "edge",
      "@class": "Knows",
      "@from": `p${nr}`,
      "@to": `p${friendOf(nr, at)}`,
    })),
  ]
    .map((line) => JSON.stringify(line))
    .join("\n");
  const batch = async (database: string, options: string) => {
    const response = await fetch(`http://127.0.0.1:2480/api/v1/batch/${database}${options}`, {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`root:${password}`).toString("base64")}`,
        "content-type": "application/x-ndjson",
      },
      body,
    });
    if (response.status !== 200) throw new Error(await response.text());
  };

  await prepare("Warm");
  await batch("Warm", "");
  await prepare("Single");
  for (let from = 0; from < people; from += 5000) {
    const rows = Array.from({ length: 5000 }, (_, at) => `(${from + at})`);
    await server.rows("Single", `INSERT INTO Person (nr) VALUES ${rows.join()}`);
  }
  const rows = [["Way", "Edges", "Edges each second"]];
  const few = edges.slice(0, 5000);
  rows.push(
    await timed("One statement for each request", few.length, async () => {
      for (const [nr, at] of few) await server.rows("Single", statement(nr, at));
    }),
  );
  const more = edges.slice(5000, 45_000);
  rows.push(
    await timed("500 statements in one script", more.length, async () => {
      for (let at = 0; at < more.length; at += 500) {
        const script_ = more.slice(at, at + 500).map(([nr, friend]) => statement(nr, friend));
        await server.rows("Single", `BEGIN; ${script_.join("; ")}; COMMIT;`, "sqlscript");
      }
    }),
  );
  await count("Single", 45_000);
  // The two ways take turns, and the middle of three rounds counts.
  const rates = new Map<string, number[]>([
    ["", []],
    ["?wal=true", []],
  ]);
  for (let round_ = 0; round_ < 3; round_++) {
    for (const [options, own] of rates) {
      const database = `Batch${round_}${options ? "Logged" : ""}`;
      await prepare(database);
      const start = performance.now();
      await batch(database, options);
      own.push(edges.length / ((performance.now() - start) / 1000));
      await count(database, edges.length);
    }
  }
  const middle = (options: string) => round(rates.get(options)?.sort((a, b) => a - b)[1] ?? NaN);
  const all = edges.length.toLocaleString("en-US");
  rows.push(["The address /batch", all, middle("")]);
  rows.push(["The address /batch, with the log", all, middle("?wal=true")]);
  return columns(rows);
};

export default script;
