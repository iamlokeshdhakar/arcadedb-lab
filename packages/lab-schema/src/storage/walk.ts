import type { HashFile } from "./hash.ts";
import { hashOf, placeInDirectory, writeKey } from "./hash.ts";
import type { LsmFile, Series } from "./lsm.ts";

/** One look during a search for a key, by the rules of the code. */
export interface Look {
  where: "open" | "root" | "merged" | "bucket";
  /** Page of the file. */
  at: number;
  found: boolean;
}

const compareText = (one: string, two: string) => {
  const [a, b] = [new TextEncoder().encode(one), new TextEncoder().encode(two)];
  const at = a.findIndex((byte, index) => byte !== b[index]);
  return at === -1 ? a.length - b.length : (a[at] ?? 0) - (b[at] ?? -1);
};

/** The order of the keys of an index with one property: texts by their bytes, numbers by their size. */
export function compareKeys(one: string, two: string, kind: number): number {
  if (kind === 1) return compareText(one, two);
  const [a, b] = [BigInt(one), BigInt(two)];
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * A search in an LSM-tree index: the open file from its newest page to its oldest, then each merge from the newest
 * to the oldest, with one look at its root page and at most one at a page below (LSMTreeIndexMutable.searchInNonCompactedIndex,
 * LSMTreeIndexCompacted.searchInCompactedIndex). The filter can spare the look at a merge. It is not read here.
 * A unique index holds one record for a key, so its search ends there. Any other search goes on to the last page.
 */
export function walkLsm(open: LsmFile, merged: Series[], key: string, unique: boolean): Look[] {
  const kind = open.keyKinds[0] ?? 0;
  const looks: Look[] = open.pages
    .filter(({ entries }) => entries > 0)
    .toReversed()
    .map(({ page, keys }) => ({ where: "open", at: page, found: keys.includes(key) }));
  for (const { root, pages } of merged.toReversed()) {
    const last = pages.at(-1)?.last ?? null;
    const outside = last === null || compareKeys(key, last, kind) > 0;
    const below = outside
      ? undefined
      : pages.findLast(({ first }) => first !== null && compareKeys(first, key, kind) <= 0);
    looks.push({ where: "root", at: root, found: false });
    if (below) looks.push({ where: "merged", at: below.page, found: below.keys.includes(key) });
  }
  const first = looks.findIndex(({ found }) => found);
  return unique && first >= 0 ? looks.slice(0, first + 1) : looks;
}

/** A search in a hash index. The first bits of the hash name an entry of the directory, and that names the bucket. */
export function walkHash(file: HashFile, key: string): Look[] | null {
  const stored = writeKey(key, file.keyKinds[0] ?? 0);
  if (!stored) return null;
  const place = file.directory[placeInDirectory(hashOf(stored), file.depth)];
  const bucket = file.buckets.find(({ page }) => page === place);
  return bucket ? [{ where: "bucket", at: bucket.page, found: bucket.keys.includes(key) }] : [];
}
