import { z } from "zod";
import {
  actionSchema,
  clientSchema,
  languageSchema,
  modeSchema,
  type Client,
  type Isolation,
} from "./scenario.ts";
import type { Reply } from "./cluster.ts";
import type { Measured } from "./measure.ts";
import type { BucketPage } from "./storage/bucket.ts";
import type { Look } from "./storage/walk.ts";

/** What the web app and the lab runner say to each other. */

const databaseName = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_]{0,29}$/, "Use a letter, then letters, digits or _, 30 at most");

export const startSchema = z.strictObject({
  scenario: z.string().max(80),
});

export const executeSchema = z.strictObject({
  /** The state the page knows. Another tab may have started something else in the meantime. */
  round: z.string().max(60),
  database: databaseName,
  language: languageSchema,
  mode: modeSchema.default("run"),
  statement: z
    .string()
    .trim()
    .min(1, "Write a statement first")
    .max(20_000, "A statement can have 20,000 characters"),
  parameters: z.record(z.string().max(60), z.json()).default({}),
  /** With an open transaction of this client, the statement is part of it. */
  client: clientSchema.optional(),
});

export const actSchema = z.strictObject({
  round: z.string().max(60),
  database: databaseName,
  action: actionSchema,
  client: clientSchema.optional(),
});

export const databaseSchema = z.strictObject({ round: z.string().max(60), name: databaseName });
export const roundSchema = z.strictObject({ round: z.string().max(60) });

export type ExecuteRequest = z.infer<typeof executeSchema>;
export type ActRequest = z.infer<typeof actSchema>;

export interface SessionView {
  id: string;
  /** The ArcadeDB that runs, as the server names itself. */
  build: string;
  /** False when the image is not the official one, for example in a test. */
  officialImage: boolean;
  scenario: string;
  round: string;
  databases: string[];
  /** True after the lab ended the database process, until the learner starts it again. */
  stopped: boolean;
  /** Ends then if nothing is run before. */
  idleUntil: string;
  /** Ends then in any case. */
  endsAt: string;
}

export type Row = Record<string, unknown>;

export interface PlanStep {
  text: string;
  children: PlanStep[];
}

export type FailureKind =
  /** ArcadeDB refused the statement. */
  | "statement"
  /** Another transaction was faster. */
  | "conflict"
  /** Another transaction holds the lock. */
  | "locked"
  /** The transaction is over, because an error ended it. */
  | "transaction-over"
  /** ArcadeDB stopped it at the time limit. */
  | "time-limit"
  /** The lab does not allow it. */
  | "not-allowed"
  /** The lab ended the database, and started it again with the first data. */
  | "restarted"
  | "too-large";

export interface Outcome {
  ok: boolean;
  /** Measured in the runner, with the way to the container and back. */
  milliseconds: number;
  rows: Row[];
  /** More rows exist than the lab asked for. */
  cut: boolean;
  plan: { text: string; steps: PlanStep[] } | null;
  failure: { kind: FailureKind; message: string } | null;
  /** For a scenario with a board. */
  after?: After;
  /** For a measurement. */
  measured?: Measured;
  /** The session after the statement. The round changes when the database had to start again. */
  session?: SessionView;
}

/** What stands in the database after a step, and which transactions the lab holds open. */
export interface After {
  /** Read outside of every transaction. */
  stored: Row[];
  open: {
    client: Client;
    isolation: Isolation;
    /** ArcadeDB has ended it after an error. The client may not know. */
    over: boolean;
  }[];
}

export interface FileEntry {
  name: string;
  bytes: number;
  /** For a file with pages. */
  id: number | null;
  pages: number | null;
  /** In words, or null when the lab doesn't know it. */
  what: string | null;
}

/** The files of a database, read from its folder. */
export interface Files {
  stopped: boolean;
  files: FileEntry[];
  /** Lines of the server log about the recovery, after the last start. */
  recovery: string[];
}

/** One page of a bucket file. */
export interface PageView {
  file: number;
  pages: number;
  page: BucketPage;
}

/** An index that the lab can open. */
export interface IndexEntry {
  name: string;
  kind: string;
  unique: boolean;
  properties: string[];
  file: number;
  bytes: number;
}

export interface KeyPageView {
  page: number;
  entries: number;
  first: string | null;
  last: string | null;
}

/** An index as its files hold it. The way to a key follows the code and is not measured. */
export interface IndexView {
  entry: IndexEntry;
  pageBytes: number;
  lsm: {
    open: KeyPageView[];
    merged: { root: number; pages: KeyPageView[] }[];
  } | null;
  hash: { buckets: { page: number; entries: number }[] } | null;
  walk: { key: string; looks: Look[] } | null;
}

/** Files and pages after a step, for readers without a database. */
export interface Sight {
  files?: Files;
  page?: PageView;
  index?: IndexView;
}

export interface BucketView {
  name: string;
  id: number;
  records: number;
}

export interface TypeView {
  name: string;
  kind: string;
  records: number;
  properties: { name: string; type: string }[];
  indexes: { name: string; kind: string; unique: boolean }[];
  buckets: BucketView[];
}

export interface Structure {
  database: string;
  types: TypeView[];
  /** Files of the engine beside the types, such as the edge lists. */
  others: BucketView[];
}

export interface GraphVertex {
  id: string;
  type: string;
  properties: Row;
}

export interface GraphEdge extends GraphVertex {
  from: string;
  to: string;
}

export interface Graph {
  vertices: GraphVertex[];
  edges: GraphEdge[];
  /** How many there are in the database. The lists above can be a sample. */
  total: { vertices: number; edges: number };
}

export type RunnerProblem =
  | "runner-missing"
  | "engine-missing"
  | "no-capacity"
  | "session-over"
  | "other-tab"
  | "busy"
  | "too-many"
  | "bad-request"
  | "failed";

export interface ProblemBody {
  problem: RunnerProblem;
  message: string;
}

/** A run of a scenario on a real ArcadeDB, kept for readers without a runner. */
export interface Recording {
  scenario: string;
  /** Of the scenario's seed and steps. A changed scenario needs a new recording. */
  hash: string;
  version: string;
  build: string;
  image: string;
  recordedOn: string;
  steps: (Pick<Outcome, "ok" | "rows" | "cut" | "plan" | "failure"> & {
    after?: After;
    measured?: Measured;
    sight?: Sight;
  })[];
  /** After the last step, for the Graph Visualizer. */
  graph: Graph | null;
}

/** What three real servers answered to a scenario of the Cluster Simulator. */
export interface Compared {
  scenario: string;
  /** Of the scenario's steps. A changed scenario has to be compared again. */
  hash: string;
  version: string;
  build: string;
  image: string;
  comparedOn: string;
  /** One for each step, or null when nobody was asked. */
  answers: ({
    status: Reply["status"];
    /** Measured. For a server that comes back, the time until it had caught up. */
    seconds: number;
    orders?: number[];
    /** So many of 100 plain reads missed the write that came right before them. */
    missed?: number;
    back?: boolean;
  } | null)[];
}
