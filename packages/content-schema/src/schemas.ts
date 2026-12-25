import { z } from "zod";

/** Stable names used in addresses, links and stored progress. */
export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens");

const versionId = z.string().regex(/^\d+\.\d+\.\d+$/, 'Use a full version such as "26.12.1"');
const isoDate = z.iso.date();
const commit = z
  .string()
  .regex(/^[0-9a-f]{40}$/, "Use the full 40-character commit, never a branch or a tag");
const sha256 = z.string().regex(/^[0-9a-f]{64}$/);
const text = z.string().trim().min(1);

export const audienceSchema = z.enum(["beginner", "intermediate", "advanced"]);
export const statusSchema = z.enum(["planned", "draft", "in-review", "published"]);
export const evidenceLevelSchema = z.enum([
  "documented",
  "source-verified",
  "tested",
  "simulation",
  "unverified",
]);

/** The one release of ArcadeDB that the site teaches. See content/version.yaml. */
export const versionSchema = z.strictObject({
  id: versionId,
  released: isoDate,
  sourceCommit: commit,
  docsCommit: commit.nullable(),
  image: text,
  imageDigest: z
    .string()
    .regex(/^sha256:[0-9a-f]{64}$/)
    .nullable(),
  /** The official release file that the example harness runs. */
  archive: z.strictObject({ url: z.url({ protocol: /^https$/ }), sha256 }),
});

export const curriculumIndexSchema = z.strictObject({
  /** Level ids in teaching order. Numbers are derived from the position. */
  levels: z.array(idSchema).min(1),
  /** Tracks run beside the levels and use a letter, for example "S". */
  tracks: z.array(z.strictObject({ id: idSchema, letter: z.string().regex(/^[A-Z]$/) })),
});

/** The light second line of a heading, without a full stop. */
const tagline = text.optional();

export const levelSchema = z.strictObject({
  id: idSchema,
  title: text,
  tagline,
  outcome: text,
  buildsOn: z.array(idSchema),
  completionCheck: text,
  modules: z.array(z.strictObject({ id: idSchema, title: text, lessons: z.array(idSchema).min(1) })).min(1),
});

export const pathsSchema = z.array(
  z.strictObject({
    id: idSchema,
    title: text,
    tagline,
    audience: text,
    summary: text,
    /** Whole levels, "level/module" or single lesson ids, in reading order. */
    route: z
      .array(
        z.union([
          z.strictObject({ level: idSchema }),
          z.strictObject({ module: z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/) }),
          z.strictObject({ lesson: idSchema }),
        ]),
      )
      .min(1),
  }),
);

export const labSchema = z.strictObject({
  id: idSchema,
  letter: z.string().regex(/^[A-Z]$/),
  title: text,
  tagline,
  teaches: text,
  learn: text,
  mode: z.enum(["simulation", "real", "hybrid"]),
  modeNote: text.nullable().default(null),
  phase: z.number().int().positive(),
  status: z.enum(["planned", "available"]),
  limits: text,
});

const selfCheckSchema = z.strictObject({
  question: text,
  options: z
    .array(z.strictObject({ text, correct: z.boolean().default(false), explanation: text }))
    .min(2)
    .refine((options) => options.filter((option) => option.correct).length === 1, {
      message: "Mark exactly one option as correct",
    }),
});

export const lessonSchema = z.strictObject({
  id: idSchema,
  title: text,
  audience: audienceSchema,
  status: statusSchema,
  prerequisites: z.array(idSchema),
  outcomes: z.array(text).min(1),
  labs: z.array(z.strictObject({ lab: idSchema, scenario: idSchema.optional() })),
  /** Research state from Phase 0: finding ids, plus what is still missing. */
  basis: z.strictObject({
    findings: z.array(z.string().regex(/^[A-Z]{2}-\d+$/)),
    needsResearch: z.boolean(),
    generalTheory: z.boolean(),
  }),
  question: text.optional(),
  limits: z.array(text).default([]),
  claims: z.array(idSchema).default([]),
  examples: z.array(idSchema).default([]),
  furtherReading: z.array(idSchema).default([]),
  selfCheck: z.array(selfCheckSchema).max(5).default([]),
  /** Raise this number when a change affects the lesson's conclusion. */
  revision: z.number().int().positive().default(1),
  lastVerified: isoDate.nullable().default(null),
  /** The second person who read the lesson against its sources. Never filled in for someone. */
  /** Who checked the lesson a second time. An AI check is never shown as the word of a person. */
  secondReview: z
    .discriminatedUnion("by", [
      z.strictObject({ by: z.literal("ai"), on: isoDate }),
      z.strictObject({ by: z.literal("person"), name: text, on: isoDate }),
    ])
    .nullable()
    .default(null),
});

const evidenceSchema = z.strictObject({
  level: evidenceLevelSchema,
  source: idSchema.optional(),
  run: idSchema.optional(),
  locator: text.optional(),
  checkedOn: isoDate.optional(),
});

export const claimSchema = z.strictObject({
  id: idSchema,
  statement: text,
  /** "measurement" is any number presented as measured. It needs a recorded run. */
  kind: z.enum(["fact", "measurement"]).default("fact"),
  evidence: z.array(evidenceSchema).min(1),
  docsDisagree: z.boolean(),
  disagreement: z.strictObject({ docsSay: text, codeShows: text }).optional(),
});

const sourceBase = { id: idSchema, title: text, verifies: text };
const pinned = {
  repository: z.string().regex(/^[\w.-]+\/[\w.-]+$/, 'Use "owner/repository"'),
  commit,
  path: text.refine((path) => !path.startsWith("/") && !path.includes(".."), "Use a repository path"),
  lines: z
    .string()
    .regex(/^\d+(?:-\d+)?$/, 'Use "120" or "120-140"')
    .optional(),
  /** Text the cited lines must contain. The source link check reads it. */
  contains: text.optional(),
};

export const sourceSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...sourceBase, kind: z.literal("source-code"), ...pinned }),
  z.strictObject({ ...sourceBase, kind: z.literal("test"), ...pinned }),
  z.strictObject({ ...sourceBase, kind: z.literal("docs"), ...pinned }),
  z.strictObject({ ...sourceBase, kind: z.literal("release-note"), ...pinned }),
  z.strictObject({
    ...sourceBase,
    kind: z.literal("article"),
    url: z.url({ protocol: /^https$/ }),
    readOn: isoDate,
  }),
]);

export const exampleSchema = z.strictObject({
  id: idSchema,
  title: text,
  language: z.enum([
    "sql",
    "sqlscript",
    "cypher",
    "gremlin",
    "graphql",
    "mongo",
    "redis",
    "java",
    "javascript",
    "python",
    "bash",
    "json",
    "http",
    /** Things to do by hand, one on each line. A script of the harness does the same. */
    "steps",
  ]),
  /** What the example starts from: an empty folder, or a fresh server on this machine. */
  needs: z.enum(["nothing", "server"]).default("server"),
  /** What the server of the session is started with. Only the first example of a session may say it. */
  settings: z.array(z.string().regex(/^-Darcadedb\.[\w.]+=\S+$/)).default([]),
  /** Runs in the same session, right after that example. */
  after: idSchema.optional(),
  /** The database that a statement runs in. The harness creates it if it is missing. */
  database: z
    .string()
    .regex(/^[A-Za-z]\w*$/)
    .optional(),
  setup: text.optional(),
  /** "{{version}}" stands for the version that the site teaches. */
  statement: text,
  /** Rows as JSON for a query, otherwise text. "…" stands for anything. */
  expected: text.optional(),
  /** The numbers are the point. The page then shows what the recorded run measured, and on which machine. */
  measured: z.boolean().default(false),
  /** "error" when the point of the example is that ArcadeDB refuses it. */
  outcome: z.enum(["ok", "error"]).default("ok"),
  /** For a program that stays open: what it prints once it is ready, and what the reader answers. */
  keepsRunning: z
    .strictObject({
      until: text,
      answers: z.array(z.strictObject({ prompt: text, answer: text })).default([]),
    })
    .optional(),
  /** What the reader types when a command asks. "{{password}}" stands for the password. */
  answers: z.array(text).default([]),
  /** The harness script that carries out the steps. */
  script: idSchema.optional(),
  /** Why the harness cannot run this here. The page shows it beside "Not tested". */
  notRun: text.optional(),
});

/** Written by the example harness only. */
export const runSchema = z.strictObject({
  id: idSchema,
  writtenBy: z.literal("example-harness"),
  example: idSchema,
  exampleHash: sha256,
  /** The harness script that ran, for an example that has one. */
  scriptHash: sha256.optional(),
  version: versionId,
  build: z.strictObject({ kind: z.enum(["release-archive", "image"]), name: text, sha256 }),
  java: text,
  settings: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  machine: text,
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime(),
  result: z.enum(["pass", "fail"]),
  /** What came back, without passwords. */
  output: z.string(),
});

export type LessonStatus = z.infer<typeof statusSchema>;
export type EvidenceLevel = z.infer<typeof evidenceLevelSchema>;
export type Version = z.infer<typeof versionSchema>;
export type CurriculumIndex = z.infer<typeof curriculumIndexSchema>;
export type LevelRecord = z.infer<typeof levelSchema>;
export type LearningPath = z.infer<typeof pathsSchema>[number];
export type Lab = z.infer<typeof labSchema>;
export type LessonRecord = z.infer<typeof lessonSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Example = z.infer<typeof exampleSchema>;
export type Run = z.infer<typeof runSchema>;
