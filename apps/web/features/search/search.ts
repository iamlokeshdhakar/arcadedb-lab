import MiniSearch from "minisearch";
import { searchLimit } from "./limit";

export interface SearchEntry {
  id: string;
  kind: "Level" | "Lesson" | "Lab" | "Part" | "Statement";
  number: string;
  title: string;
  outcome: string;
  href: string;
  planned: boolean;
}

export type Search = (query: string) => SearchEntry[];

/** Finds entries by lesson number, or by words in titles and outcomes. */
export function createSearch(entries: SearchEntry[], limit = searchLimit): Search {
  const engine = new MiniSearch<SearchEntry>({
    fields: ["title", "outcome"],
    searchOptions: {
      boost: { title: 3 },
      prefix: true,
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      combineWith: "AND",
    },
  });
  engine.addAll(entries);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));

  return (input) => {
    const query = input.trim();
    if (!query) return [];
    if (/^(\d+|s)(\.\d*)*$/i.test(query)) {
      const wanted = query.toUpperCase().replace(/\.$/, "");
      const numbered = entries.filter(
        (entry) => entry.number === wanted || entry.number.startsWith(`${wanted}.`),
      );
      if (numbered.length > 0) return numbered.slice(0, limit);
    }
    return engine
      .search(query)
      .slice(0, limit)
      .flatMap((result) => byId.get(String(result.id)) ?? []);
  };
}
