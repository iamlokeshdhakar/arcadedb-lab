import { describe, expect, it } from "vitest";
import {
  browserProgressStore,
  emptyProgress,
  lessonState,
  parseProgress,
  progressKey,
  recordVisit,
  setCompleted,
} from "@/features/progress/store";

const now = "2026-12-23T10:00:00.000Z";
const place = { id: "buckets", href: "/learn/data-organization/buckets", number: "3.1.2", title: "Buckets" };

function memory(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  } as Storage;
}

describe("progress", () => {
  it("moves from new to visited, completed and updated", () => {
    let progress = emptyProgress;
    expect(lessonState(progress, "buckets", 1)).toBe("new");
    progress = recordVisit(progress, place, now);
    expect(lessonState(progress, "buckets", 1)).toBe("visited");
    progress = setCompleted(progress, "buckets", 1, now);
    expect(lessonState(progress, "buckets", 1)).toBe("completed");
    expect(lessonState(progress, "buckets", 2)).toBe("updated");
    expect(lessonState(setCompleted(progress, "buckets", null, now), "buckets", 1)).toBe("visited");
  });

  it("keeps a completion and the last part when a lesson is opened again", () => {
    let progress = recordVisit(emptyProgress, { ...place, section: { id: "limits", title: "Limits" } }, now);
    progress = setCompleted(progress, "buckets", 1, now);
    progress = recordVisit(progress, place, now);
    expect(lessonState(progress, "buckets", 1)).toBe("completed");
    expect(progress.last?.section?.id).toBe("limits");
  });

  it("belongs to the stable id, so a new number changes nothing", () => {
    const progress = setCompleted(emptyProgress, "buckets", 1, now);
    expect(lessonState(recordVisit(progress, { ...place, number: "9.9.9" }, now), "buckets", 1)).toBe(
      "completed",
    );
  });
});

describe("stored progress", () => {
  it.each(["", "not json", "null", "[]", '{"lessons":{"a":5},"last":{"id":1}}'])("survives %j", (raw) => {
    expect(parseProgress(raw)).toEqual(emptyProgress);
  });

  it("drops an address that leads out of the lab", () => {
    for (const href of ["https://example.com", "//example.com", "javascript:alert(1)"]) {
      expect(parseProgress(JSON.stringify({ lessons: {}, last: { ...place, href } })).last).toBeNull();
    }
  });

  it("is written and cleared", () => {
    const storage = memory();
    const store = browserProgressStore(() => storage);
    store.write(recordVisit(store.read(), place, now));
    expect(storage.getItem(progressKey)).toContain("buckets");
    expect(browserProgressStore(() => storage).read().last?.id).toBe("buckets");
    store.clear();
    expect(store.read()).toEqual(emptyProgress);
  });

  it("still works for the visit when storage is blocked", () => {
    const store = browserProgressStore(() => {
      throw new Error("blocked");
    });
    store.write(recordVisit(store.read(), place, now));
    expect(store.read().last?.id).toBe("buckets");
  });
});
