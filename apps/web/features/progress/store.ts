/**
 * Reading progress. The interface leaves room for another store later, for example
 * one behind an account. Phase 1 keeps everything in the browser.
 */
export interface LessonProgress {
  visitedAt: string;
  completedAt?: string;
  /** The lesson's revision at that time. A higher one means "updated since". */
  completedRevision?: number;
}

export interface LastPosition {
  id: string;
  href: string;
  number: string;
  title: string;
  section?: { id: string; title: string };
}

export interface Progress {
  lessons: Record<string, LessonProgress>;
  last: LastPosition | null;
}

export interface ProgressStore {
  read(): Progress;
  write(progress: Progress): void;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

export const emptyProgress: Progress = { lessons: {}, last: null };
export const progressKey = "arcadedb-lab.progress.v1";

/** Stored text can be old or edited by hand. Anything unexpected is dropped. */
export function parseProgress(raw: string | null): Progress {
  if (!raw) return emptyProgress;
  try {
    const data = JSON.parse(raw) as Partial<Progress> | null;
    if (!data || typeof data !== "object") return emptyProgress;
    const lessons: Progress["lessons"] = {};
    for (const [id, entry] of Object.entries(data.lessons ?? {})) {
      if (typeof entry?.visitedAt !== "string") continue;
      lessons[id] = {
        visitedAt: entry.visitedAt,
        ...(typeof entry.completedAt === "string" && {
          completedAt: entry.completedAt,
          completedRevision: Number(entry.completedRevision) || 1,
        }),
      };
    }
    const last = data.last;
    const usable =
      typeof last?.id === "string" &&
      typeof last.title === "string" &&
      typeof last.number === "string" &&
      // Only addresses inside the lab. A stored value never leads elsewhere.
      typeof last.href === "string" &&
      /^\/(?!\/)/.test(last.href);
    return { lessons, last: usable ? last : null };
  } catch {
    return emptyProgress;
  }
}

export function browserProgressStore(storage: () => Storage): ProgressStore {
  let raw: string | null = null;
  let current: Progress = emptyProgress;
  let blocked = false;
  const listeners = new Set<() => void>();
  const announce = () => listeners.forEach((listener) => listener());

  function read(): Progress {
    if (blocked) return current;
    try {
      const stored = storage().getItem(progressKey);
      if (stored !== raw) {
        raw = stored;
        current = parseProgress(stored);
      }
    } catch {
      blocked = true;
    }
    return current;
  }

  function write(progress: Progress) {
    current = progress;
    try {
      const text = JSON.stringify(progress);
      storage().setItem(progressKey, text);
      raw = text;
    } catch {
      // Storage is full or switched off. Progress then lasts until the tab closes.
      blocked = true;
    }
    announce();
  }

  return {
    read,
    write,
    clear() {
      current = emptyProgress;
      raw = null;
      try {
        storage().removeItem(progressKey);
      } catch {
        blocked = true;
      }
      announce();
    },
    subscribe(listener) {
      const onStorage = (event: StorageEvent) => {
        if (event.key === progressKey || event.key === null) listener();
      };
      listeners.add(listener);
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
  };
}

export function recordVisit(progress: Progress, last: LastPosition, now: string): Progress {
  const known = progress.lessons[last.id];
  const section = last.section ?? (progress.last?.id === last.id ? progress.last.section : undefined);
  return {
    lessons: { ...progress.lessons, [last.id]: { ...known, visitedAt: now } },
    last: { ...last, ...(section && { section }) },
  };
}

export function setCompleted(progress: Progress, id: string, revision: number | null, now: string): Progress {
  const visitedAt = progress.lessons[id]?.visitedAt ?? now;
  const entry: LessonProgress =
    revision === null ? { visitedAt } : { visitedAt, completedAt: now, completedRevision: revision };
  return { ...progress, lessons: { ...progress.lessons, [id]: entry } };
}

export type LessonState = "new" | "visited" | "completed" | "updated";

export function lessonState(progress: Progress, id: string, revision: number): LessonState {
  const entry = progress.lessons[id];
  if (!entry) return "new";
  if (!entry.completedAt) return "visited";
  return (entry.completedRevision ?? 1) < revision ? "updated" : "completed";
}
