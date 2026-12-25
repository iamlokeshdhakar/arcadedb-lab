import { cpus, totalmem, type } from "node:os";
import {
  follows,
  generator,
  quantile,
  type Measured,
  type Point,
  type Row,
  type Work,
} from "@lab/lab-schema";
import { limits } from "./limits.ts";

/** What a measurement needs from the session. Both are the learner's own rights and container. */
export interface Bench {
  /** Sends a statement on a connection of its own, and throws when ArcadeDB refuses it. */
  ask(statement: string, parameters?: Row, language?: "sql" | "sqlscript"): Promise<Row[]>;
  /** The time that the processors have worked for ArcadeDB since it started, in seconds. */
  worked(): Promise<number>;
}

const seed = 2612;
const people = 1_000;
/** So many of them are asked, the same ones in each round and in each graph. */
const asked = 150;
const shelf = 20_000;
const { rounds, sliceMs, warmMs, readings } = limits.measure;

interface Slice {
  /** Milliseconds of each answer, in the order in which they came. */
  times: number[];
  /** From the first request to the last answer. */
  milliseconds: number;
  worked: number;
}

/** One value of the knob: how to ask once, and how to clean up between two rounds. */
interface Trial {
  at: number;
  statement: string;
  clients: number;
  ask: (turn: number) => Promise<unknown>;
  /** Asks exactly so often in place of asking for a while. */
  turns?: number;
  /** Records that one answer stands for, for the limit of what is stored. */
  records?: number;
  after?: () => Promise<unknown>;
}

/** Each client waits for its answer before it asks again. */
async function slice(bench: Bench, trial: Trial, forMs: number): Promise<Slice> {
  const { ask, clients, turns, records } = trial;
  const before = await bench.worked();
  const times: number[] = [];
  let turn = 0;
  const from = performance.now();
  const more = () => {
    if (turns) return turn < turns;
    if (records && turn * records >= readings) return false;
    // Every slice has at least a few answers, also when one takes long.
    return performance.now() - from < forMs || turn < 3;
  };
  const client = async () => {
    while (more()) {
      const mine = turn++;
      const begin = performance.now();
      await ask(mine);
      times[mine] = performance.now() - begin;
    }
  };
  await Promise.all(Array.from({ length: clients }, client));
  const milliseconds = performance.now() - from;
  return { times, milliseconds, worked: (await bench.worked()) - before };
}

/** Writes the rows in parts, because ArcadeDB takes at most 1 MB at once. */
async function fill(bench: Bench, into: string, rows: string[]) {
  for (let from = 0; from < rows.length; from += 5_000)
    await bench.ask(`INSERT INTO ${into} VALUES ${rows.slice(from, from + 5_000).join(",")}`);
}

const isbn = (number: number) => `B${number}`;

async function library(bench: Bench, name: string, size: number, index: boolean) {
  await bench.ask(`DROP TYPE ${name} IF EXISTS UNSAFE`);
  await bench.ask(`CREATE DOCUMENT TYPE ${name}`);
  await bench.ask(`CREATE PROPERTY ${name}.isbn STRING`);
  const rows = Array.from({ length: size }, (_, number) => `('${isbn(number)}',${1950 + (number % 75)})`);
  await fill(bench, `${name} (isbn, year)`, rows);
  if (index) await bench.ask(`CREATE INDEX ON ${name} (isbn) UNIQUE`);
}

const cut = (value: number) => Math.round(value * 100) / 100;

function pointOf(at: number, slices: Slice[], records = 1): Point {
  const all = slices.flatMap(({ times }) => times);
  const middles = slices.map(({ times }) => quantile(times, 0.5));
  const seconds = slices.reduce((sum, { milliseconds }) => sum + milliseconds, 0) / 1000;
  return {
    at,
    answers: all.length,
    median: cut(quantile(all, 0.5)),
    between: [cut(Math.min(...middles)), cut(Math.max(...middles))],
    perSecond: Math.round((all.length * records) / seconds),
    cpus: cut(slices.reduce((sum, { worked }) => sum + worked, 0) / seconds),
  };
}

/** Two questions of one person at once: whom they follow, and who else follows those. */
const twoHops = (name: string) =>
  `SELECT count(*) AS found FROM (SELECT expand(out('${name}Follows').in('${name}Follows')) FROM ${name} WHERE id = :id)`;

async function network(bench: Bench, name: string, edges: [number, number][]) {
  await bench.ask(`DROP TYPE ${name}Follows IF EXISTS UNSAFE`);
  await bench.ask(`DROP TYPE ${name} IF EXISTS UNSAFE`);
  await bench.ask(`CREATE VERTEX TYPE ${name}`);
  await bench.ask(`CREATE EDGE TYPE ${name}Follows`);
  await bench.ask(`CREATE PROPERTY ${name}.id INTEGER`);
  await bench.ask(`CREATE INDEX ON ${name} (id) UNIQUE`);
  await fill(
    bench,
    `${name} (id)`,
    Array.from({ length: people }, (_, id) => `(${id})`),
  );
  const rows = await bench.ask(`SELECT id, @rid AS rid FROM ${name}`);
  const rids = new Map(rows.map(({ id, rid }) => [id, rid]));
  for (let from = 0; from < edges.length; from += 1_000) {
    const part = edges.slice(from, from + 1_000);
    const lines = part.map(
      ([who, whom]) => `CREATE EDGE ${name}Follows FROM ${rids.get(who)} TO ${rids.get(whom)};`,
    );
    await bench.ask(lines.join("\n"), undefined, "sqlscript");
  }
}

/** Fills the database and says how to ask. */
async function prepare(bench: Bench, work: Work, at: number): Promise<Trial & { passed?: number }> {
  const random = generator(seed);
  const any = (most: number) => Math.floor(random() * most);
  switch (work) {
    case "scan":
    case "lookup": {
      const name = `Book_${at}`;
      await library(bench, name, at, work === "lookup");
      const statement = `SELECT FROM ${name} WHERE isbn = :isbn`;
      return { at, statement, clients: 1, ask: () => bench.ask(statement, { isbn: isbn(any(at)) }) };
    }
    case "even":
    case "uneven": {
      const name = work === "even" ? "Even" : "Uneven";
      const edges = follows(people, at, work === "uneven", seed);
      await network(bench, `${name}_${at}`, edges);
      const statement = twoHops(`${name}_${at}`);
      const followers = Array.from({ length: people }, () => 0);
      for (const [, whom] of edges) followers[whom] = (followers[whom] ?? 0) + 1;
      const passed = Array.from({ length: people }, () => 0);
      for (const [who, whom] of edges) passed[who] = (passed[who] ?? 0) + (followers[whom] ?? 0);
      const chosen = Array.from({ length: asked }, () => any(people));
      return {
        ...{ at, statement, clients: 1, turns: asked },
        passed: quantile(
          chosen.map((id) => passed[id] ?? 0),
          0.5,
        ),
        ask: (turn) => bench.ask(statement, { id: chosen[turn % asked] }),
      };
    }
    case "store": {
      const name = `Reading_${at}`;
      await bench.ask(`DROP TYPE ${name} IF EXISTS UNSAFE`);
      await bench.ask(`CREATE DOCUMENT TYPE ${name}`);
      const values = () => Array.from({ length: at }, () => `(${any(50)}, ${any(1000)})`).join(", ");
      const statement = (rows: string) => `INSERT INTO ${name} (sensor, value) VALUES ${rows}`;
      return {
        ...{ at, clients: 1, records: at },
        statement: statement(at > 1 ? "(7, 512), (31, 88), …" : "(7, 512)"),
        ask: () => bench.ask(statement(values())),
        after: () => bench.ask(`TRUNCATE TYPE ${name} UNSAFE`),
      };
    }
    case "crowd": {
      // One type is enough for all of them, because nobody writes.
      const statement = `SELECT count(*) AS books FROM Shelf WHERE year = :year`;
      return { at, statement, clients: at, ask: () => bench.ask(statement, { year: 1950 + any(75) }) };
    }
  }
}

/** What a measurement leaves behind when it ends, well or not. */
async function clear(bench: Bench, work: Work, at: number[]) {
  const names = {
    scan: (value: number) => [`Book_${value}`],
    lookup: (value: number) => [`Book_${value}`],
    even: (value: number) => [`Even_${value}Follows`, `Even_${value}`],
    uneven: (value: number) => [`Uneven_${value}Follows`, `Uneven_${value}`],
    store: (value: number) => [`Reading_${value}`],
    crowd: () => ["Shelf"],
  }[work];
  for (const name of new Set(at.flatMap(names))) await bench.ask(`DROP TYPE ${name} IF EXISTS UNSAFE`);
}

/**
 * Loads the data, warms up, and then measures every value once in each round. The values take turns, so that
 * whatever else the computer does meanwhile meets all of them.
 */
export async function measure(bench: Bench, work: Work, wanted: number[]): Promise<Measured> {
  const at = [...new Set(wanted)].sort((one, two) => one - two);
  try {
    if (work === "crowd") await library(bench, "Shelf", shelf, false);
    const trials: Awaited<ReturnType<typeof prepare>>[] = [];
    for (const value of at) trials.push(await prepare(bench, work, value));

    const nothing = {
      at: 0,
      statement: "SELECT 1 AS one",
      clients: 1,
      ask: () => bench.ask("SELECT 1 AS one"),
    };
    await slice(bench, nothing, warmMs);
    for (const trial of trials) {
      const { at: value, statement, clients, ask, records } = trial;
      await slice(bench, { at: value, statement, clients, ask, ...(records && { records }) }, warmMs);
      await trial.after?.();
    }

    const slices = trials.map((): Slice[] => []);
    const trips: Slice[] = [];
    for (let round = 0; round < rounds; round++) {
      trips.push(await slice(bench, nothing, sliceMs / 4));
      for (const [index, trial] of trials.entries()) {
        slices[index]?.push(await slice(bench, trial, sliceMs));
        await trial.after?.();
      }
    }
    const points = trials.map(({ at: value, passed }, index) => {
      const own = slices[index] ?? [];
      const point = pointOf(value, own, work === "store" ? value : 1);
      if (passed === undefined) return point;
      // The middle of the rounds for each person, so that a pause of the computer doesn't look like a star.
      const each = Array.from({ length: asked }, (__, person) =>
        quantile(
          own.map(({ times }) => times[person] ?? 0),
          0.5,
        ),
      );
      return { ...point, spread: { slowest: cut(Math.max(...each)), passed } };
    });
    const [processor] = cpus();
    return {
      ...{ work, points, rounds, seed },
      statement: trials.at(-1)?.statement ?? "",
      trip: cut(
        quantile(
          trips.flatMap(({ times }) => times),
          0.5,
        ),
      ),
      limits: { cpus: limits.cpus, memoryMb: limits.memoryMb, heapMb: limits.heapMb },
      computer: {
        system: { Darwin: "macOS", Windows_NT: "Windows" }[type()] ?? type(),
        processor: processor?.model.trim() ?? "",
        cpus: cpus().length,
        memoryGb: Math.round(totalmem() / 1024 ** 3),
      },
      measuredAt: new Date().toISOString(),
    };
  } finally {
    // When the database is gone, there is nothing to clean up, and the first error says why.
    await clear(bench, work, at).catch(() => undefined);
  }
}
