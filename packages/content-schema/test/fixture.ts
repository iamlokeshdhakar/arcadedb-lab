import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parse, stringify } from "yaml";

const original = resolve(import.meta.dirname, "../../../content");

type Data = Record<string, unknown>;

/** A throwaway copy of the real content, so that each rule is broken in a realistic place. */
export class ContentCopy {
  readonly root = mkdtempSync(join(tmpdir(), "lab-content-"));

  constructor() {
    cpSync(original, this.root, { recursive: true });
  }

  write(file: string, data: Data | string) {
    const path = join(this.root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, typeof data === "string" ? data : stringify(data));
  }

  /** Changes some fields of a file and keeps the rest. */
  edit(file: string, change: Data) {
    this.write(file, { ...(parse(readFileSync(join(this.root, file), "utf8")) as Data), ...change });
  }

  remove() {
    rmSync(this.root, { recursive: true, force: true });
  }
}

/** The release that content/version.yaml names, with the commit of its code. */
export const release = parse(readFileSync(join(original, "version.yaml"), "utf8")) as {
  id: string;
  sourceCommit: string;
};

export const lessonFile = "lessons/buckets/lesson.yaml";

/** A lesson that is only an idea so far. */
export const plannedLesson = (id: string): Data => ({
  id,
  title: "A lesson to come",
  audience: "beginner",
  status: "planned",
  prerequisites: [],
  outcomes: ["Know more"],
  labs: [],
  basis: { findings: [], needsResearch: true, generalTheory: false },
});

/** Turns a planned lesson into a complete published one. Tests then take one part away. */
export function publishBuckets(copy: ContentCopy) {
  copy.write("sources/sample-source.yaml", {
    id: "sample-source",
    kind: "source-code",
    title: "LocalBucket.java",
    verifies: "The page layout",
    repository: "ArcadeData/arcadedb",
    commit: release.sourceCommit,
    path: "engine/src/main/java/com/arcadedb/engine/LocalBucket.java",
    lines: "1-2",
  });
  copy.write("claims/sample-claim.yaml", {
    id: "sample-claim",
    statement: "A bucket is a file of pages.",
    evidence: [{ level: "source-verified", source: "sample-source", checkedOn: "2026-12-23" }],
    docsDisagree: false,
  });
  copy.write("examples/sample-example.yaml", {
    id: "sample-example",
    title: "Count cities",
    language: "sql",
    statement: "SELECT count(*) FROM City;",
  });
  copy.write(
    "lessons/buckets/index.mdx",
    '## A file of pages.\n\n<Claim id="sample-claim" />\n\n<Example id="sample-example" />\n',
  );
  const option = (text: string, correct: boolean) => ({ text, correct, explanation: "Because." });
  copy.edit(lessonFile, {
    status: "published",
    question: "What is a bucket?",
    claims: ["sample-claim"],
    examples: ["sample-example"],
    limits: ["This is a test."],
    selfCheck: ["One?", "Two?"].map((question) => ({
      question,
      options: [option("Yes", true), option("No", false)],
    })),
    lastVerified: "2026-12-23",
    secondReview: { by: "ai", on: "2026-12-23" },
  });
}
