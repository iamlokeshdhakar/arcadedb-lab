import {
  describeFile,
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
  type KeyPage,
  type LogEntry,
} from "@lab/lab-schema/storage";
import type { FileEntry, Files, IndexEntry, IndexView, PageView, Row } from "@lab/lab-schema";
import { setTimeout as sleep } from "node:timers/promises";
import type { Instance } from "./driver.ts";
import { limits } from "./limits.ts";
import { Problem } from "./problem.ts";

const home = (database: string) => `/lab/databases/${database}`;
const log = /^txlog_\d+\.wal$/;

/**
 * Reads the files of a learner's database, and changes nothing in it. The files are read while ArcadeDB runs, and
 * no statement runs at the same time. ArcadeDB writes a page to its file a moment after the commit, so a page is
 * read again until it has the version that the log names.
 *
 * A request names a file by its number, never by a path. The names come from the list of the folder.
 */
export class DatabaseFiles {
  private readonly instance: Instance;
  private readonly database: string;
  private readonly stopped: boolean;
  private readonly recovered: boolean;

  constructor(
    instance: Instance,
    database: string,
    { stopped, recovered }: { stopped: boolean; recovered: boolean },
  ) {
    this.instance = instance;
    this.database = database;
    this.stopped = stopped;
    this.recovered = recovered;
  }

  /** What the folder holds. `ls` writes: rights, links, owner, group, bytes, three parts of the date, name. */
  private async list(): Promise<FileEntry[]> {
    const text = (await this.instance.run(["ls", "-lnA", home(this.database)])).toString("utf8");
    return text.split("\n").flatMap((line) => {
      const found = /^-\S+\s+\d+\s+\d+\s+\d+\s+(\d+)\s+\S+\s+\S+\s+\S+\s(.+)$/.exec(line);
      const [, size, name] = found ?? [];
      if (!size || !name) return [];
      const paged = readFileName(name);
      const bytes = Number(size);
      return {
        ...{ name, bytes, id: paged?.id ?? null },
        pages: paged ? Math.floor(bytes / paged.pageBytes) : null,
        what: describeFile(name),
      };
    });
  }

  private path(name: string) {
    if (name.includes("/") || name.startsWith("."))
      throw new Problem("bad-request", "There is no such file.");
    return `${home(this.database)}/${name}`;
  }

  private read({ name, bytes }: FileEntry): Promise<Buffer> {
    if (bytes > limits.readBytes) {
      throw new Problem("bad-request", "This file is too large to show here. Your statements still work.");
    }
    // It may have grown since the list was read, but not by more than a few pages.
    return this.instance.run(["cat", this.path(name)], limits.readBytes * 2);
  }

  /** The entries of the log, or of its end when it is long. */
  private async entries(files: FileEntry[]): Promise<LogEntry[]> {
    const logs = files.filter(({ name, bytes }) => log.test(name) && bytes > 0);
    const found = await Promise.all(
      logs.map(async ({ name, bytes }) => {
        const cut = bytes > limits.readLogBytes;
        const command = cut ? ["tail", "-c", String(limits.readLogBytes)] : ["cat"];
        const data = await this.instance.run([...command, this.path(name)], limits.readLogBytes * 4);
        return readLog(data, cut).entries;
      }),
    );
    return found.flat();
  }

  private async recovery(): Promise<string[]> {
    const data = await this.instance.run(["cat", "/lab/log/arcadedb.log.0"], limits.logMb * 2_000_000);
    const lines = data.toString("utf8").split("\n");
    const start = lines.findLastIndex((line) => line.includes("was not closed properly"));
    if (start < 0) return [];
    return lines
      .slice(start)
      .filter((line) => line.includes(`'${this.database}'`) || /recovery/i.test(line))
      .map((line) => line.replace(/^\S+ \S+ \w+\s+\[\w+\]\s+(<\S+>\s+)?/, ""))
      .slice(0, 5);
  }

  async files(): Promise<Files> {
    const files = await this.list();
    return {
      stopped: this.stopped,
      files: files.sort((one, two) => (one.id ?? 1e9) - (two.id ?? 1e9) || one.name.localeCompare(two.name)),
      recovery: this.stopped || !this.recovered ? [] : await this.recovery().catch(() => []),
    };
  }

  /** The bytes of one file, once every page has the version that the log names. */
  private async settled(id: number) {
    const until = Date.now() + limits.settleMs;
    for (;;) {
      const files = await this.list();
      const file = files.find((entry) => entry.id === id);
      const paged = file && readFileName(file.name);
      if (!file || !paged) throw new Problem("bad-request", "There is no such file.");
      const newest = new Map<number, number>();
      for (const { pages } of await this.entries(files)) {
        for (const change of pages)
          if (change.file === id)
            newest.set(change.page, Math.max(change.version, newest.get(change.page) ?? 0));
      }
      const data = await this.read(file);
      const late = [...newest].some(([page, version]) => {
        const at = page * paged.pageBytes;
        return at + 4 > data.length || data.readInt32BE(at) < version;
      });
      if (!late || this.stopped || Date.now() > until) return { files, paged, data };
      await sleep(50);
    }
  }

  /** One page of records. */
  async page(id: number, number: number): Promise<PageView> {
    const { files, paged, data } = await this.settled(id);
    if (paged.ending !== "bucket") throw new Problem("bad-request", "This file holds no records.");
    const pages = Math.floor(data.length / paged.pageBytes);
    if (number >= pages) throw new Problem("bad-request", "This file has no such page.");
    const bytes = data.subarray(number * paged.pageBytes, (number + 1) * paged.pageBytes);
    const dictionary = files.find((file) => file.name.endsWith(".dict"));
    const names = dictionary
      ? readNames(await this.read(dictionary), readFileName(dictionary.name)?.pageBytes ?? 65536)
      : [];
    return { file: id, pages, page: readBucketPage(bytes, id, number, { format: paged.format, names }) };
  }

  /** The indexes that `schema:indexes` lists. Each bucket of a type has a part of its own, with a file. */
  async indexes(rows: Row[]): Promise<IndexEntry[]> {
    const files = await this.list();
    return rows.flatMap((row) => {
      const file = files.find(({ id }) => id !== null && id === row.fileId);
      const properties = (row.properties as string[][] | undefined)?.flat() ?? [];
      if (!file) return [];
      return {
        name: `${row.typeName}[${properties.join(",")}]`,
        kind: String(row.indexType),
        unique: row.unique === true,
        ...{ properties, file: Number(row.fileId), bytes: file.bytes },
      };
    });
  }

  async index(entry: IndexEntry, wanted: string | null): Promise<IndexView> {
    const key = entry.properties.length === 1 ? wanted : null;
    const { files, paged, data } = await this.settled(entry.file);
    const base = { entry: { ...entry, bytes: data.length }, pageBytes: paged.pageBytes };
    try {
      if (paged.ending.endsWith("hashidx")) {
        const hash = readHashFile(data, paged.pageBytes);
        const looks = key === null ? null : walkHash(hash, key);
        return {
          ...{ ...base, lsm: null },
          hash: { buckets: hash.buckets.map(({ page, keys }) => ({ page, entries: keys.length })) },
          walk: looks && key !== null ? { key, looks } : null,
        };
      }
      if (!/^n?umtidx$/.test(paged.ending)) throw new RangeError("Another kind of index");
      const open = readOpenFile(data, paged.pageBytes);
      const below = open.merged > 0 ? files.find(({ id }) => id === open.merged) : undefined;
      const merged = below ? readMergedFile(await this.read(below), paged.pageBytes) : [];
      if (below) base.entry.bytes += below.bytes;
      return {
        ...{ ...base, hash: null },
        lsm: {
          open: open.pages.map(summary),
          merged: merged.map(({ root, pages }) => ({ root, pages: pages.map(summary) })),
        },
        walk:
          key === null || !writeKey(key, open.keyKinds[0] ?? 0)
            ? null
            : { key, looks: walkLsm(open, merged, key, entry.unique) },
      };
    } catch (error) {
      if (!(error instanceof RangeError) && !(error instanceof SyntaxError)) throw error;
      throw new Problem("bad-request", "The lab reads indexes over one text or one whole number only.");
    }
  }
}

const summary = ({ page, entries, first, last }: KeyPage) => ({ page, entries, first, last });
