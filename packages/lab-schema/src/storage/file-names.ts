/** What a file of a database folder is. Everything comes from its name, as in the engine (ST-1). */
export interface FileName {
  /** `Book_0` in `Book_0.1.65536.v0.bucket`. */
  part: string;
  id: number;
  pageBytes: number;
  format: number;
  ending: string;
}

export function readFileName(name: string): FileName | null {
  const found = /^(.+)\.(\d+)\.(\d+)\.v(\d+)\.([a-z]+)$/.exec(name);
  if (!found) return null;
  const [, part = "", id, pageBytes, format, ending = ""] = found;
  return { part, id: Number(id), pageBytes: Number(pageBytes), format: Number(format), ending };
}

const endings: Record<string, string> = {
  dict: "Names of types and properties, each stored once",
  bucket: "Records",
  umtidx: "Index, unique: the pages that take new keys",
  numtidx: "Index: the pages that take new keys",
  uctidx: "Index, unique: merged and sorted pages",
  nuctidx: "Index: merged and sorted pages",
  bfidx: "Filter that lets a search skip merged pages",
  uhashidx: "Hash index, unique",
  nhashidx: "Hash index",
};

const others: [RegExp, string][] = [
  [/^schema\.json$/, "Types, properties, buckets and indexes"],
  [/^schema\.prev\.json$/, "The schema before the last change"],
  [/^configuration\.json$/, "Settings of this database"],
  [/^statistics\.json$/, "Counts and free space, written at a clean close"],
  [/^database\.lck$/, "Says that the database is open. After a crash it starts the recovery"],
  [/^last-tx-id\.bin$/, "Number of the last transaction"],
  [/^txlog_\d+\.wal$/, "Write-ahead log: changes, written before the pages"],
];

const edgeLists = /_(out|in)_edges$/;

/** In words, or null for a file this lab doesn't know. */
export function describeFile(name: string): string | null {
  const paged = readFileName(name);
  if (!paged) return others.find(([pattern]) => pattern.test(name))?.[1] ?? null;
  if (paged.ending === "bucket") {
    const direction = edgeLists.exec(paged.part)?.[1];
    if (direction) return `Edge lists: ${direction === "out" ? "outgoing" : "incoming"} edges`;
  }
  return endings[paged.ending] ?? null;
}
