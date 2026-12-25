import { Bytes } from "./bytes.ts";
import { pageHeader } from "./dictionary.ts";
import { readValue } from "./values.ts";

/** One page of an LSM-tree index (index/lsm/LSMTreeIndexAbstract.java). */
export interface KeyPage {
  page: number;
  entries: number;
  first: string | null;
  last: string | null;
  /** In the order of the page, which is the order of the keys. */
  keys: string[];
}

export interface Series {
  /** Holds the first key of each page below it. */
  root: number;
  pages: KeyPage[];
}

export interface LsmFile {
  pages: KeyPage[];
  /** File with the merged pages, or 0. Only the header page of the open file names it. */
  merged: number;
  keyKinds: number[];
}

const fixed = 13;

interface Header {
  keyKinds: number[];
  merged: number;
  bytes: number;
}

function readHeader(page: Bytes): Header {
  const count = page.byte(pageHeader + fixed + 4);
  const keyKinds = Array.from({ length: count }, (_, index) => page.byte(pageHeader + fixed + 5 + index));
  return { keyKinds, merged: page.int(pageHeader + fixed), bytes: fixed + 5 + count };
}

function readKeyPage(page: Bytes, number: number, { keyKinds, bytes }: Header): KeyPage {
  const entries = page.int(pageHeader + 4);
  const table = pageHeader + (number === 0 ? bytes : fixed);
  if (entries < 0 || table + entries * 4 > page.length) throw new RangeError("This is not a page of keys");
  const keys = Array.from({ length: entries }, (_, index) =>
    readKey(page, pageHeader + page.int(table + index * 4), keyKinds),
  );
  return {
    page: number,
    entries,
    first: keys[0] ?? null,
    last: keys.at(-1) ?? null,
    keys,
  };
}

/** Each part of a key: a byte that says whether it has a value, then the value. */
export function readKey(page: Bytes, start: number, kinds: number[]): string {
  let at = start;
  return kinds
    .map((kind) => {
      if (page.byte(at++) === 0) return "null";
      const { text, bytes } = readValue(page, at, kind, []);
      if (text === null) throw new RangeError("The lab doesn't read keys of this kind");
      at += bytes;
      return text;
    })
    .join(", ");
}

const cut = (file: Uint8Array, pageBytes: number) =>
  Array.from(
    { length: Math.floor(file.length / pageBytes) },
    (_, index) => new Bytes(file.subarray(index * pageBytes, (index + 1) * pageBytes)),
  );

/** The file that takes new keys. */
export function readOpenFile(file: Uint8Array, pageBytes: number): LsmFile {
  const pages = cut(file, pageBytes);
  const [first] = pages;
  if (!first) return { pages: [], merged: 0, keyKinds: [] };
  const header = readHeader(first);
  return {
    pages: pages.map((page, number) => readKeyPage(page, number, header)),
    merged: header.merged,
    keyKinds: header.keyKinds,
  };
}

/**
 * The file with the merged pages: for each merge a root page, then its pages in order. The first page of the
 * file is the root of the first merge, and it also says how many pages count. Later ones are left over from a
 * merge that did not finish.
 */
export function readMergedFile(file: Uint8Array, pageBytes: number): Series[] {
  const pages = cut(file, pageBytes);
  const [main] = pages;
  if (!main) return [];
  const header = readHeader(main);
  const place = (page: Bytes) => page.int(pageHeader + 9);
  const series: Series[] = [];
  for (const [number, page] of pages.slice(0, place(main)).entries()) {
    if (number === 0 || place(page) === 0) series.push({ root: number, pages: [] });
    else series.at(-1)?.pages.push(readKeyPage(page, number, header));
  }
  return series;
}
