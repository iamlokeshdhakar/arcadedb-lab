import type { ArtName } from "@/components/ui/Art";
import type { Tone } from "@/components/ui/tone";

/** One color for each level, in turn, so that a new level needs no design work. */
const tints = ["coral", "lilac", "mustard", "leaf", "peach", "mist"] as const satisfies Tone[];

export function tintAt(position: number): Tone {
  return tints[position % tints.length] ?? "coral";
}

const drawings: Record<string, ArtName> = {
  // Levels
  fundamentals: "database",
  "data-models": "models",
  "data-organization": "buckets",
  graph: "graph",
  "sql-and-query-execution": "query",
  indexing: "index",
  "storage-engine": "storage",
  transactions: "transaction",
  performance: "performance",
  "server-and-interfaces": "server",
  "high-availability": "cluster",
  production: "production",
  "source-code": "code",
  // Labs
  "arcadedb-playground": "playground",
  "graph-visualizer": "graph",
  "query-playground": "query",
  "index-visualizer": "index",
  "storage-explorer": "storage",
  "transaction-simulator": "transaction",
  "performance-playground": "performance",
  "cluster-simulator": "cluster",
  // Paths
  foundations: "database",
  "application-developer": "query",
  "engine-internals": "storage",
  operations: "production",
};

export function artOf(id: string): ArtName {
  return drawings[id] ?? "database";
}
