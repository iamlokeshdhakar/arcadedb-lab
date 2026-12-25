import { Bytes } from "./bytes.ts";
import { pageHeader } from "./dictionary.ts";
import { readKey } from "./lsm.ts";

export interface HashBucket {
  page: number;
  /** Also the ones on further pages, when this one was full and could not be split. */
  keys: string[];
}

/** index/hash/HashIndexBucket.java, format 3. */
export interface HashFile {
  /** How many bits of the hash choose the entry of the directory. */
  depth: number;
  keyKinds: number[];
  /** The page for each value of those bits. */
  directory: number[];
  buckets: HashBucket[];
}

export function readHashFile(file: Uint8Array, pageBytes: number): HashFile {
  const pages = Math.floor(file.length / pageBytes);
  const pageAt = (number: number) => {
    if (number < 0 || number >= pages) throw new RangeError(`There is no page ${number}`);
    return new Bytes(file.subarray(number * pageBytes, (number + 1) * pageBytes));
  };
  const main = pageAt(0);
  const depth = main.int(pageHeader);
  const count = main.byte(pageHeader + 8);
  const keyKinds = Array.from({ length: count }, (_, index) => main.byte(pageHeader + 9 + index));
  const start = main.int(pageHeader + 9 + count + 2);
  const perPage = Math.floor((pageBytes - pageHeader) / 4);
  const directory = Array.from({ length: 2 ** depth }, (_, index) =>
    pageAt(start + Math.floor(index / perPage)).int(pageHeader + (index % perPage) * 4),
  );
  const keysOf = (page: Bytes) =>
    Array.from({ length: page.short(pageHeader + 2) }, (_, index) =>
      readKey(page, pageHeader + page.short(pageBytes - (index + 1) * 3), keyKinds),
    );
  const buckets = [...new Set(directory)].map((number) => {
    const page = pageAt(number);
    const keys = keysOf(page);
    let left = pages;
    for (let next = page.int(pageHeader + 4); next !== -1 && left > 0; left--) {
      const further = pageAt(next);
      keys.push(...keysOf(further));
      next = further.int(pageHeader + 4);
    }
    return { page: number, keys };
  });
  return { depth, keyKinds, directory, buckets };
}

const word = (value: bigint) => BigInt.asUintN(64, value);
const turn = (value: bigint, bits: bigint) => word((value << bits) | (value >> (64n - bits)));
const one = 0xff51afd7ed558ccdn;
const two = 0xc4ceb9fe1a85ec53n;
const mix = (part: bigint) => word(turn(word(part * one), 31n) * two);

/** HashIndexBucket.murmurHash64. */
export function hashOf(key: Uint8Array): bigint {
  const part = (from: number, bytes: number) =>
    key
      .subarray(from, from + bytes)
      .reduce((sum, byte, index) => sum | (BigInt(byte) << BigInt(8 * index)), 0n);
  const whole = Math.floor(key.length / 8);
  let hash = 0xcafebabedeadbeefn;
  for (let index = 0; index < whole; index++) {
    hash = word(turn(hash ^ mix(part(index * 8, 8)), 27n) * 5n + 0x52dce729n);
  }
  if (key.length % 8 > 0) hash ^= mix(part(whole * 8, key.length % 8));
  hash ^= BigInt(key.length);
  hash = word((hash ^ (hash >> 33n)) * one);
  hash = word((hash ^ (hash >> 33n)) * two);
  return hash ^ (hash >> 33n);
}

/** The first bits of the hash are the place in the directory. */
export const placeInDirectory = (hash: bigint, depth: number) => Number(hash >> BigInt(64 - depth));

function unsigned(value: bigint): number[] {
  const bytes: number[] = [];
  let rest = word(value);
  while (rest >= 0x80n) {
    bytes.push(Number(rest & 0x7fn) | 0x80);
    rest >>= 7n;
  }
  return [...bytes, Number(rest)];
}

const whole = new Set([3, 4, 5]);

/** A key as the index stores it, or null when the text is no key of this kind. Texts and whole numbers only. */
export function writeKey(text: string, kind: number): Uint8Array | null {
  if (kind === 1) {
    const bytes = new TextEncoder().encode(text);
    return Uint8Array.from([1, ...unsigned(BigInt(bytes.length)), ...bytes]);
  }
  if (!whole.has(kind) || !/^-?\d{1,18}$/.test(text)) return null;
  const value = BigInt(text);
  return Uint8Array.from([1, ...unsigned((value << 1n) ^ (value >> 63n))]);
}
