import { z } from "zod";
import { eventSchema } from "./cluster.ts";
import { fits, mostValues, workNames } from "./measure.ts";

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens");
const text = z.string().trim().min(1);

export const languageSchema = z.enum(["sql", "sqlscript", "opencypher"]);
export const modeSchema = z.enum(["run", "explain", "profile"]);

/** A program that talks to the database. Each can have one open transaction. */
export const clientSchema = z.enum(["A", "B", "C"]);
export const isolationSchema = z.enum(["READ_COMMITTED", "REPEATABLE_READ"]);

/** What the lab does beside statements. Each one happens for real. */
export const actionSchema = z.discriminatedUnion("do", [
  z.strictObject({ do: z.literal("begin"), isolation: isolationSchema.default("READ_COMMITTED") }),
  z.strictObject({ do: z.literal("commit") }),
  z.strictObject({ do: z.literal("rollback") }),
  /** Ends the database process at once. */
  z.strictObject({ do: z.literal("kill") }),
  z.strictObject({ do: z.literal("start") }),
  /** Runs one of the prepared measurements, once for each value. */
  z
    .strictObject({
      do: z.literal("measure"),
      work: z.enum(workNames),
      at: z.array(z.number().int()).min(1).max(mostValues),
    })
    .refine(({ work, at }) => at.every((value) => fits(work, value)), {
      message: "This is more, or less, than the lab measures",
    }),
]);

/** What a statement does to the records of the board, for the model of the transactions. */
const effectSchema = z.discriminatedUnion("do", [
  z.strictObject({ do: z.literal("read") }),
  z.strictObject({ do: z.literal("write"), record: z.string(), value: z.string() }),
  /** It works with other records. */
  z.strictObject({ do: z.literal("elsewhere") }),
]);

/** What a lab opens after the step ran: a page of a bucket, or a key in an index. */
const lookSchema = z.strictObject({
  bucket: z.string().optional(),
  page: z.number().int().nonnegative().default(0),
  /** As ArcadeDB names it, for example `Book[isbn]`. */
  index: text.optional(),
  key: text.optional(),
});

/** Settings of a traversal in the Graph Visualizer. The statement is made from them. */
export const walkSchema = z.strictObject({
  /** The vertex to start from, by its type and its name. */
  from: z.strictObject({ type: text, name: text }),
  direction: z.enum(["out", "in", "both"]),
  /** An edge type, or null for all of them. */
  edge: z.string().nullable().default(null),
  depth: z.number().int().min(1).max(6),
});

/** What a recorded run must show. A test compares it with a real ArcadeDB. */
const expectSchema = z.strictObject({
  rows: z.number().int().nonnegative().optional(),
  /** Texts that must appear in the answer, the plan or the error. */
  contains: z.array(text).default([]),
  absent: z.array(text).default([]),
  error: z.boolean().default(false),
  /** What the client gets from the cluster. The simulator and three real servers must both answer so. */
  answer: z
    .strictObject({
      status: z.union([z.literal(200), z.literal(409), z.literal(503), z.literal(504), z.literal("none")]),
      /** The orders that a read finds. */
      orders: z.array(z.number().int()).optional(),
      /** Real servers are so close to each other in time that this happens now and then, and not each time. */
      sometimes: z.boolean().default(false),
    })
    .optional(),
  /**
   * How the numbers of a measurement must relate, as ones that differ from computer to computer can't be compared.
   * The value at one place is at least so many times the value at the other.
   */
  measured: z
    .array(
      z.strictObject({
        of: z.enum(["median", "slowest", "perSecond"]),
        at: z.number().int(),
        times: z.number().positive(),
        than: z.number().int(),
      }),
    )
    .default([]),
});

const statementSchema = z.strictObject({ language: languageSchema.default("sql"), statement: text });

const stepSchema = z
  .strictObject({
    title: text,
    /** What to do and what to look at, in one or two sentences. */
    text,
    language: languageSchema.default("sql"),
    statement: text.optional(),
    walk: walkSchema.optional(),
    action: actionSchema.optional(),
    /** For the Cluster Simulator. It never reaches the lab runner of a learner. */
    cluster: eventSchema.optional(),
    /** Who does it. Without one, a statement is a transaction of its own. */
    client: clientSchema.optional(),
    effect: effectSchema.optional(),
    look: lookSchema.optional(),
    parameters: z.record(z.string(), z.json()).optional(),
    mode: modeSchema.default("run"),
    /** Asked before the step runs. */
    predict: z
      .strictObject({ question: text, options: z.array(text).min(2).max(4), answer: text })
      .optional(),
    /** Shown after the step ran as written. */
    note: text.optional(),
    expect: expectSchema,
  })
  .refine(
    ({ statement, walk, action, cluster }) => [statement, walk, action, cluster].filter(Boolean).length === 1,
    { message: "Give a statement, a walk, an action or an event of the cluster, and only one of them" },
  )
  .refine(({ action, client }) => client || !action || !["begin", "commit", "rollback"].includes(action.do), {
    message: "Say which client does it",
  })
  .refine(({ predict }) => !predict || predict.options.includes(predict.answer), {
    message: "The answer must be one of the options",
  });

export const scenarioSchema = z.strictObject({
  id,
  lab: id,
  /** Position in the list of its lab. */
  order: z.number().int().positive(),
  /** Scenarios of one group stand together in the list. */
  group: text,
  title: text,
  goal: text,
  /** Brings a new database to the first state. */
  seed: z.array(statementSchema).default([]),
  steps: z.array(stepSchema).min(1),
  /** Records that a lab shows after each step, read outside of every transaction. */
  board: z
    .strictObject({
      ...{ type: text, name: text, value: text },
      /** What the first data holds, by name. The model of the transactions begins here. */
      start: z.record(text, text),
    })
    .optional(),
  /** For the Cluster Simulator: who must confirm a write. */
  quorum: z.enum(["majority", "all"]).optional(),
  /** Lessons to read first. A page links only the ones that are written. */
  lessons: z.array(id).default([]),
  /** Findings of docs/phase-0/05 or tests of docs/phase-3 that it rests on. */
  basis: z.array(text).min(1),
});

export type Language = z.infer<typeof languageSchema>;
export type Mode = z.infer<typeof modeSchema>;
export type Walk = z.infer<typeof walkSchema>;
export type Client = z.infer<typeof clientSchema>;
export type Isolation = z.infer<typeof isolationSchema>;
export type Action = z.infer<typeof actionSchema>;
export type Board = NonNullable<z.infer<typeof scenarioSchema>["board"]>;
export type ScenarioStep = z.infer<typeof stepSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
