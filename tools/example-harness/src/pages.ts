import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Reads the files of a database that is closed, or whose pages have reached the disk. */

export interface Slot {
  /** Where the record begins on the page, or 0 for a free place. */
  at: number;
  /** The number in front of the record: its length, or a negative mark for a piece of a large one. */
  size: number;
  bytes: Buffer;
  /** For a piece of a large record: how much it holds, and the position of the next one, or 0. */
  piece?: { size: number; next: number };
}

export interface Page {
  number: number;
  version: number;
  slots: Slot[];
}

const pageHeader = 8;
const firstPiece = -2;
const nextPiece = -3;
const recordsStart = 2 + 2048 * 4;

/** ArcadeDB writes small numbers in few bytes: 7 bits in each, and the sign in the lowest bit. */
export function readNumber(bytes: Buffer, at: number): { value: number; next: number } {
  let raw = 0n;
  let shift = 0n;
  let next = at;
  for (;;) {
    const byte = bytes[next++];
    if (byte === undefined) throw new Error("The number is cut off");
    raw |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) break;
    shift += 7n;
  }
  return { value: Number((raw >> 1n) ^ -(raw & 1n)), next };
}

export const filesOf = (home: string, database: string) => {
  const folder = join(home, "databases", database);
  return readdirSync(folder)
    .sort()
    .map((name) => ({ name, path: join(folder, name) }));
};

/** The pages of an ordinary bucket: a header of 8 bytes, a list of 2,048 places, then the records. */
export function pagesOf(home: string, database: string, bucket: string): Page[] {
  const file = filesOf(home, database).find(
    ({ name }) => name.startsWith(`${bucket}.`) && name.endsWith(".bucket"),
  );
  if (!file) throw new Error(`No bucket ${bucket}`);
  const pageSize = Number(file.name.split(".").at(-3));
  const bytes = readFileSync(file.path);
  return Array.from({ length: Math.floor(bytes.length / pageSize) }, (_, number) => {
    const page = bytes.subarray(number * pageSize, (number + 1) * pageSize);
    const content = page.subarray(pageHeader);
    const slots = Array.from({ length: content.readUInt16BE(0) }, (_, slot) => {
      const at = content.readUInt32BE(2 + slot * 4);
      if (at === 0) return { at, size: 0, bytes: Buffer.alloc(0) };
      if (at < recordsStart) throw new Error(`Place ${slot} points into the list of places`);
      const { value, next } = readNumber(content, at);
      const bytes = content.subarray(next, next + Math.max(value, 0));
      if (value !== firstPiece && value !== nextPiece) return { at, size: value, bytes };
      const piece = { size: content.readInt32BE(next), next: Number(content.readBigInt64BE(next + 4)) };
      return { at, size: value, bytes, piece };
    });
    return { number, version: page.readInt32BE(0), slots };
  });
}

/** The entries of the log: which transaction changed which bytes of which page. */
export function logOf(path: string) {
  const bytes = readFileSync(path);
  const entries: {
    transaction: bigint;
    changes: { file: number; page: number; from: number; to: number }[];
  }[] = [];
  let at = 0;
  while (at + 24 <= bytes.length) {
    const transaction = bytes.readBigInt64BE(at);
    const count = bytes.readInt32BE(at + 16);
    at += 24;
    const changes = Array.from({ length: count }, () => {
      const [file, page, from, to] = [0, 4, 8, 12].map((offset) => bytes.readInt32BE(at + offset));
      if (file === undefined || page === undefined || from === undefined || to === undefined) {
        throw new Error("The entry is cut off");
      }
      at += 24 + (to - from + 1);
      return { file, page, from, to };
    });
    if (bytes.readBigInt64BE(at + 4) !== 9371515385058702n) throw new Error("The entry has no proper end");
    at += 12;
    entries.push({ transaction, changes });
  }
  return entries;
}
