import { Bytes } from "./bytes.ts";

export interface LogPage {
  file: number;
  page: number;
  /** First and last byte that changed, counted from the start of the page. */
  from: number;
  to: number;
  /** Version of the page after this change. */
  version: number;
}

export interface LogEntry {
  /** Place in the file. */
  at: number;
  bytes: number;
  transaction: number;
  /** Milliseconds since 1970. */
  time: number;
  pages: LogPage[];
}

export interface Log {
  entries: LogEntry[];
  /** False when the last entry has no end, as after a power failure in the middle of a write. */
  complete: boolean;
}

const magic = 9371515385058702n;
const head = 24;
const pageHead = 24;
const foot = 12;

/** Where the first whole entry starts in the end of a log file. An entry repeats its size at its end. */
function firstWhole(log: Bytes): number {
  let at = log.length;
  while (at >= foot) {
    const start = at - foot - log.int(at - foot) - head;
    if (start < 0 || start >= at) break;
    at = start;
  }
  return at;
}

/**
 * The write-ahead log (engine/WALFile.java). Entries stand one after the other, and each ends with a fixed number.
 * With `onlyEnd`, the data is the end of a longer file and can start in the middle of an entry.
 */
export function readLog(data: Uint8Array, onlyEnd = false): Log {
  const log = new Bytes(data);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const entries: LogEntry[] = [];
  let at = onlyEnd ? firstWhole(log) : 0;
  while (at + head <= data.length) {
    const count = log.int(at + 16);
    const size = log.int(at + 20);
    const end = at + head + size;
    if (count < 0 || size < 0 || end + foot > data.length) return { entries, complete: false };
    if (log.int(end) !== size || view.getBigInt64(end + 4) !== magic) return { entries, complete: false };
    const pages: LogPage[] = [];
    let next = at + head;
    for (let left = count; left > 0; left--) {
      const [file, page, from, to, version] = [0, 4, 8, 12, 16].map((offset) => log.int(next + offset)) as [
        number,
        number,
        number,
        number,
        number,
      ];
      pages.push({ file, page, from, to, version });
      next += pageHead + (to - from + 1);
    }
    entries.push({ at, bytes: end + foot - at, transaction: log.long(at), time: log.long(at + 8), pages });
    at = end + foot;
  }
  return { entries, complete: at === data.length };
}
