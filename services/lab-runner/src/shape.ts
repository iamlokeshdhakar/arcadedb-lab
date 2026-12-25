import type { FailureKind, Graph, Outcome, PlanStep, Row, Structure } from "@lab/lab-schema";
import type { Answer } from "./arcadedb.ts";

const text = (value: unknown) => (typeof value === "string" ? value : "");

interface RawStep {
  description?: string;
  subSteps?: RawStep[];
}

/** The first line of a step names it. What follows belongs to it or repeats its children. */
function planStep(raw: RawStep): PlanStep {
  const children = (raw.subSteps ?? []).map(planStep);
  const lines = text(raw.description).split("\n");
  const own = children.length > 0 ? lines.slice(0, 1) : lines;
  return { text: own.map((line) => line.trim()).join("\n"), children };
}

function planOf(body: Answer["body"]): Outcome["plan"] {
  const plan = body.explainPlan as { type?: string; steps?: RawStep[] } | undefined;
  const written = text(body.explain);
  if (!written && !plan) return null;
  // The text of a Cypher plan says more than its steps, so only an SQL plan becomes a tree.
  const steps = plan?.type === "OpenCypherExecutionPlan" ? [] : (plan?.steps ?? []).map(planStep);
  return { text: written, steps };
}

function rowsOf(body: Answer["body"]): Row[] {
  return Array.isArray(body.result)
    ? body.result.map((row) => (typeof row === "object" && row !== null ? (row as Row) : { value: row }))
    : [];
}

const kinds: [RegExp, FailureKind][] = [
  [/SecurityException$/, "not-allowed"],
  [/LockTimeoutException$/, "locked"],
  [/TimeoutException$/, "time-limit"],
  [/ConcurrentModificationException$/, "conflict"],
  [/HttpSessionException$/, "transaction-over"],
];

/** ArcadeDB names the reason in the class of the exception. */
export function outcomeOf({ status, body }: Answer, milliseconds: number): Outcome {
  if (status === 200 || status === 204) {
    return {
      ok: true,
      milliseconds,
      rows: rowsOf(body),
      cut: body.truncated === true,
      plan: planOf(body),
      failure: null,
    };
  }
  const detail = text(body.detail) || text(body.error) || `ArcadeDB answered with ${status}`;
  const exception = text(body.exception);
  const kind = kinds.find(([pattern]) => pattern.test(exception))?.[1];
  return {
    ok: false,
    milliseconds,
    rows: [],
    cut: false,
    plan: null,
    failure: {
      kind: kind ?? (detail.includes("arcadedb.command.timeout") ? "time-limit" : "statement"),
      message: detail.slice(0, 2000),
    },
  };
}

interface RawType {
  name: string;
  type: string;
  records: number;
  buckets: string[];
  properties: { name: string; type: string }[];
  indexes: { name: string; type?: string; unique?: boolean }[];
}

interface RawBucket {
  name: string;
  fileId: number;
  records: number;
}

export function structureOf(database: string, rawTypes: Row[], rawBuckets: Row[]): Structure {
  const buckets = (rawBuckets as unknown as RawBucket[]).map(({ name, fileId, records }) => ({
    name,
    id: fileId,
    records,
  }));
  const types = (rawTypes as unknown as RawType[]).map((type) => ({
    name: type.name,
    kind: type.type,
    records: type.records,
    properties: type.properties.map(({ name, type: kind }) => ({ name, type: kind })),
    indexes: type.indexes.map(({ name, type: kind, unique }) => ({
      name,
      kind: kind ?? "",
      unique: unique === true,
    })),
    buckets: buckets.filter((bucket) => type.buckets.includes(bucket.name)),
  }));
  const owned = new Set(types.flatMap((type) => type.buckets.map((bucket) => bucket.name)));
  return { database, types, others: buckets.filter((bucket) => !owned.has(bucket.name)) };
}

/** Keeps the edges whose two ends are in the sample, so that no line ends in nothing. */
export function graphOf(vertices: Row[], edges: Row[], total: Graph["total"]): Graph {
  const known = new Set(vertices.map((row) => text(row["@rid"])));
  const own = (row: Row) => Object.fromEntries(Object.entries(row).filter(([name]) => !name.startsWith("@")));
  const base = (row: Row) => ({ id: text(row["@rid"]), type: text(row["@type"]), properties: own(row) });
  return {
    vertices: vertices.map(base),
    edges: edges
      .map((row) => ({ ...base(row), from: text(row["@out"]), to: text(row["@in"]) }))
      .filter((edge) => known.has(edge.from) && known.has(edge.to)),
    total,
  };
}
