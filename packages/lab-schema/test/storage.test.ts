import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  compareKeys,
  hashOf,
  placeInDirectory,
  readBucketPage,
  readFileName,
  readHashFile,
  readLog,
  readMergedFile,
  readNames,
  readOpenFile,
  walkHash,
  walkLsm,
  writeKey,
} from "../src/storage/index.ts";

/** Files that a real server wrote, with the statements in test/files/README.md. */
const file = (name: string) => gunzipSync(readFileSync(resolve(import.meta.dirname, "files", `${name}.gz`)));

const bucketPage = 65_536;
const pagesOf = (data: Buffer, size: number) =>
  Array.from({ length: data.length / size }, (_, page) => data.subarray(page * size, (page + 1) * size));

describe("the files of a database", () => {
  const names = readNames(file("names.dict"), bucketPage);
  const pages = pagesOf(file("note.bucket"), bucketPage).map((data, page) =>
    readBucketPage(data, 1, page, { names }),
  );

  it("shows the places of each page, also of a record in parts", () => {
    // The place of the deleted record holds the second part of the long one now.
    expect(pages.flatMap(({ slots }) => slots).map(({ rid, state }) => [rid, state])).toEqual([
      ["#1:0", "record"],
      ["#1:1", "next-part"],
      ["#1:2", "record"],
      ["#1:2048", "first-part"],
      ["#1:4096", "next-part"],
    ]);
  });

  it("reads the values of a record by the names of the dictionary", () => {
    const eggs = new Map(pages[0]?.slots[2]?.holds);
    expect(eggs.get("title")).toBe("Eggs");
    expect([...eggs.values()]).toEqual(expect.arrayContaining(["10", "true"]));
    // A text that goes on in another part is not guessed.
    expect([...new Map(pages[1]?.slots[0]?.holds).values()]).toContain("…");
  });

  it("reads the log up to its end, with a version for each page", () => {
    const { entries, complete } = readLog(file("log.wal"));
    expect(complete).toBe(true);
    const versions = entries.flatMap(({ pages }) =>
      pages.filter(({ file, page }) => file === 1 && page === 0).map((change) => change.version),
    );
    expect(Math.max(...versions)).toBe(5);
    expect(versions).toEqual([...versions].sort((one, two) => one - two));
  });

  it("notices a log entry that was cut off", () => {
    const data = file("log.wal");
    const whole = readLog(data);
    const cut = readLog(data.subarray(0, data.length - 3));
    expect(cut.complete).toBe(false);
    expect(cut.entries).toHaveLength(whole.entries.length - 1);
  });

  it("reads every key of a sorted index in its order", () => {
    const { pages, keyKinds } = readOpenFile(file("code.lsm"), 262_144);
    const keys = pages.flatMap((page) => page.keys);
    expect(keys).toEqual(Array.from({ length: 3000 }, (_, index) => String(index + 1)));
    expect(compareKeys("9", "10", keyKinds[0] ?? 0)).toBeLessThan(0);
  });

  it("finds every key of a hash index at the place that the hash names", () => {
    const read = readHashFile(file("serial.hash"), 4_096);
    expect(read.buckets.flatMap(({ keys }) => keys)).toHaveLength(3000);
    expect(read.directory).toHaveLength(2 ** read.depth);
    for (const { page, keys } of read.buckets) {
      for (const key of keys) {
        const stored = writeKey(key, read.keyKinds[0] ?? 0);
        if (!stored) throw new Error(`${key} can't be written`);
        expect(read.directory[placeInDirectory(hashOf(stored), read.depth)]).toBe(page);
      }
    }
    expect(walkHash(read, "1234")?.at(-1)?.found).toBe(true);
    expect(walkHash(read, "3001")?.at(-1)?.found).toBe(false);
    expect(walkHash(read, "no number")).toBeNull();
  });

  it("follows a search through the new pages, the root and one merged page", () => {
    const open = readOpenFile(file("word-open.lsm"), 262_144);
    const merged = readMergedFile(file("word-merged.lsm"), 262_144);
    const keys = [...open.pages, ...merged.flatMap(({ pages }) => pages)].flatMap((page) => page.keys);
    expect(new Set(keys).size).toBe(5501);
    // A merged file is sorted from its first page to its last.
    const sorted = merged[0]?.pages.flatMap((page) => page.keys) ?? [];
    expect(sorted).toEqual([...sorted].sort((one, two) => compareKeys(one, two, 1)));
    for (const key of [keys[0], keys[700], keys.at(-1), "apple"]) {
      const looks = walkLsm(open, merged, key ?? "", false);
      expect(
        looks.filter(({ found }) => found),
        key?.slice(0, 8),
      ).toHaveLength(1);
      expect(looks.filter(({ where }) => where === "merged").length).toBeLessThanOrEqual(1);
    }
    expect(walkLsm(open, merged, "zzz", false).some(({ found }) => found)).toBe(false);
  });
});

it("a unique index ends its search at the first find, another one goes on", () => {
  const page = (at: number, keys: string[]) => ({
    ...{ page: at, entries: keys.length, keys },
    ...{ first: keys[0] ?? null, last: keys.at(-1) ?? null },
  });
  const open = { merged: 0, keyKinds: [1], pages: [page(0, ["a"]), page(1, ["a", "b"])] };
  expect(walkLsm(open, [], "b", true).map(({ at }) => at)).toEqual([1]);
  expect(walkLsm(open, [], "a", false).map(({ at }) => at)).toEqual([1, 0]);
});

it("reads the names of files, and nothing else", () => {
  expect(readFileName("Note_0.1.65536.v0.bucket")).toMatchObject({ id: 1, pageBytes: 65_536 });
  for (const name of ["schema.json", "txlog_0.wal", "database.lck"])
    expect(readFileName(name), name).toBeNull();
});

it("says so when a page is no page", () => {
  const broken = Buffer.alloc(bucketPage, 0xff);
  expect(() => readBucketPage(broken, 1, 0)).toThrow(RangeError);
  expect(readLog(Buffer.alloc(0)).entries).toEqual([]);
  expect(readLog(Buffer.alloc(500, 0xff)).entries).toEqual([]);
});
