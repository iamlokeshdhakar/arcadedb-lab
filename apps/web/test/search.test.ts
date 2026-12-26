import { describe, expect, it } from "vitest";
import { createSearch, type SearchEntry } from "@/features/search/search";

const entry = (id: string, number: string, title: string, outcome: string): SearchEntry => ({
  id,
  number,
  title,
  outcome,
  kind: "Lesson",
  href: `/${id}`,
  planned: true,
});
const search = createSearch([
  entry("a", "4.3.1", "How a vertex stores its edges", "Explain the two list pointers of a vertex"),
  entry("b", "4.3.2", "Edge chunks and how they grow", "Trace the growth of an edge list"),
  entry("c", "3.1.2", "Buckets", "Explain what a bucket holds"),
  entry("d", "S.1.1", "Map of the repository", "Find the module for a behavior"),
]);
const ids = (query: string) => search(query).map((result) => result.id);

describe("search", () => {
  it("puts a match in the title before one in the outcome", () => {
    expect(ids("edge")).toEqual(expect.arrayContaining(["a", "b"]));
    expect(ids("vertex")[0]).toBe("a");
  });
  it("reads outcomes, starts of words and small typing mistakes", () => {
    expect(ids("pointers")).toEqual(["a"]);
    expect(ids("buck")).toEqual(["c"]);
    expect(ids("vertx")).toEqual(["a"]);
  });
  it("finds a lesson by its number", () => {
    expect(ids("4.3")).toEqual(["a", "b"]);
    expect(ids("4.3.2")).toEqual(["b"]);
    expect(ids("s.1")).toEqual(["d"]);
  });
  it("returns nothing for nothing", () => {
    expect(ids("  ")).toEqual([]);
    expect(ids("zzzz")).toEqual([]);
  });
});
