import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Row } from "@lab/lab-schema";
import type { Session } from "../../src/session.ts";
import { empty, inside, open, say, works } from "./help.ts";

/** What the lab reads from the files, compared with what ArcadeDB says about the same database. */
describe("the files", () => {
  let session: Session;
  beforeAll(async () => {
    session = await open();
  });
  afterAll(() => session.close());

  const fileOf = async (part: string) => {
    const { files } = await session.files("lab");
    const file = files.find(({ name }) => name.startsWith(`${part}.`));
    if (!file || file.id === null) throw new Error(`There is no file of ${part}`);
    return { ...file, id: file.id };
  };

  it("shows every record at the place that its id names, after many changes", async () => {
    await session.reset(empty);
    await say(session, "CREATE DOCUMENT TYPE Note BUCKETS 1");
    const script = `LET $i = 0;
      WHILE ($i < 5000) { INSERT INTO Note SET n = $i, body = 'number ' + $i; LET $i = $i + 1; }
      DELETE FROM Note WHERE n % 7 = 3;
      UPDATE Note SET body = 'a longer text than before, for number ' + n WHERE n % 5 = 0;
      INSERT INTO Note SET n = 9001, body = 'late';`;
    expect((await say(session, script, "sqlscript")).failure).toBeNull();
    const file = await fileOf("Note_0");
    const { pages } = await session.page("lab", file.id, 0);
    const records: string[] = [];
    const seen = new Map<string, string>();
    for (let number = 0; number < pages; number++) {
      const { page } = await session.page("lab", file.id, number);
      for (const { rid, state, holds } of page.slots) {
        // A record that moved or was cut keeps its slot, and its other parts have slots of their own.
        if (["record", "first-part", "pointer"].includes(state)) records.push(rid);
        const body = new Map(holds).get("body");
        if (state === "record" && body) seen.set(rid, body);
      }
    }
    const { rows } = await say(session, "SELECT @rid AS id, body FROM Note ORDER BY @rid LIMIT 500");
    const { rows: total } = await say(session, "SELECT count(*) AS n FROM Note");
    expect(records).toHaveLength(Number(total[0]?.n));
    expect(seen.size).toBeGreaterThan(500);
    const known = new Map(rows.map((row: Row) => [String(row.id), String(row.body)]));
    const both = [...seen].filter(([rid]) => known.has(rid));
    expect(both.length).toBeGreaterThan(200);
    for (const [rid, body] of both) expect(body, rid).toBe(known.get(rid));
  });

  it("finds each key of both kinds of index where ArcadeDB finds it", async () => {
    await session.reset(empty);
    for (const statement of [
      "CREATE DOCUMENT TYPE Part BUCKETS 1",
      "CREATE PROPERTY Part.code INTEGER",
      "CREATE PROPERTY Part.word STRING",
      "CREATE INDEX ON Part (code) UNIQUE_HASH",
      "CREATE INDEX ON Part (word) UNIQUE",
    ])
      expect((await say(session, statement)).failure).toBeNull();
    const script = `LET $i = 0;
      WHILE ($i < 6000) { INSERT INTO Part SET code = $i * 3 - 500, word = 'w' + ($i * 3); LET $i = $i + 1; }`;
    expect((await say(session, script, "sqlscript")).failure).toBeNull();
    const all = await session.indexes("lab");
    expect(all.map(({ name }) => name).sort()).toEqual(["Part[code]", "Part[word]"]);
    for (const [name, property, keys] of [
      ["Part[code]", "code", ["-500", "-497", "-1", "0", "1", "1000", "17497", "17498", "2000000000"]],
      ["Part[word]", "word", ["w0", "w1", "w3", "w17997", "w17998", "W0", "", "w9999999", "é"]],
    ] as const) {
      for (const key of keys) {
        const value = property === "code" ? key : `'${key}'`;
        const { rows } = await say(session, `SELECT FROM Part WHERE ${property} = ${value}`);
        const { walk } = await session.index("lab", name, key);
        expect(walk?.looks.at(-1)?.found, `${name} ${key}`).toBe(rows.length === 1);
      }
      const { walk } = await session.index("lab", name, "no number");
      if (property === "code") expect(walk).toBeNull();
    }
  });

  it("reads nothing but the files of the learner's own databases", async () => {
    await session.reset(empty);
    await say(session, "CREATE DOCUMENT TYPE Note BUCKETS 1");
    await say(session, "INSERT INTO Note SET n = 1");
    const { files } = await session.files("lab");
    for (const { name } of files) expect(name).not.toMatch(/\//);
    // Another number, a file without pages, a page that isn't there.
    const { id } = await fileOf("Note_0");
    await expect(session.page("lab", 999, 0)).rejects.toThrow("There is no such file.");
    await expect(session.page("lab", 0, 0)).rejects.toThrow();
    await expect(session.page("lab", id, 999)).rejects.toThrow();
    for (const name of ["..", "../config", "lab/../..", "other", ""]) {
      await expect(session.files(name), name).rejects.toThrow();
      await expect(session.indexes(name), name).rejects.toThrow();
    }
    await expect(session.index("lab", "../../run/root", "x")).rejects.toThrow("There is no index");
    // A link that a hostile learner would need can't be made by a statement. The reader passes over it anyway.
    await inside(session, "ln -s /lab/run/root /lab/databases/lab/Root_0.77.65536.v0.bucket");
    expect((await session.files("lab")).files.some(({ name }) => name.startsWith("Root_0"))).toBe(false);
    await expect(session.page("lab", 77, 0)).rejects.toThrow("There is no such file.");
    await inside(session, "rm /lab/databases/lab/Root_0.77.65536.v0.bucket");
    expect(await works(session)).toBe(true);
  });

  it("a page that isn't what it seems is refused, and the session goes on", async () => {
    await session.reset(empty);
    await inside(session, "head -c 65536 /dev/urandom > /lab/databases/lab/Broken_0.88.65536.v0.bucket");
    await inside(session, "head -c 9000000 /dev/zero > /lab/databases/lab/Large_0.89.65536.v0.bucket");
    await expect(session.page("lab", 88, 0)).rejects.toThrow();
    await expect(session.page("lab", 89, 0)).rejects.toThrow("too large");
    expect((await session.files("lab")).files.length).toBeGreaterThan(5);
    expect(await works(session)).toBe(true);
  });
});
