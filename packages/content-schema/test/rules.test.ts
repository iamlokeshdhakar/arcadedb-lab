import { mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildCurriculum } from "../src/curriculum.ts";
import { exampleHash } from "../src/hash.ts";
import { ContentError, loadContent } from "../src/load.ts";
import { exampleSchema } from "../src/schemas.ts";
import { ContentCopy, lessonFile, plannedLesson, publishBuckets, release } from "./fixture.ts";

let copy: ContentCopy;
beforeEach(() => {
  copy = new ContentCopy();
});
afterEach(() => {
  copy.remove();
});

function problems(): string[] {
  try {
    loadContent(copy.root, { includeDev: true });
    return [];
  } catch (error) {
    if (!(error instanceof ContentError)) throw error;
    return error.issues.map((issue) => `${issue.file}: ${issue.message}`);
  }
}

const expectProblem = (part: string) => {
  expect(problems()).toEqual(expect.arrayContaining([expect.stringContaining(part)]));
};

const run = (change: Record<string, unknown> = {}) => ({
  id: "sample-run",
  writtenBy: "example-harness",
  example: "sample-example",
  exampleHash: exampleHash(
    exampleSchema.parse({
      id: "sample-example",
      title: "Count cities",
      language: "sql",
      statement: "SELECT count(*) FROM City;",
    }),
    release.id,
  ),
  version: release.id,
  build: { kind: "release-archive", name: "a.tar.gz", sha256: "a".repeat(64) },
  java: "21",
  output: "[]",
  settings: {},
  machine: "test machine",
  startedAt: "2026-12-23T10:00:00Z",
  endedAt: "2026-12-23T10:00:01Z",
  result: "pass",
  ...change,
});
const testedClaim = (runId?: string) => ({
  evidence: [
    { level: "tested", ...(runId && { run: runId }) },
    { level: "source-verified", source: "sample-source", checkedOn: "2026-12-23" },
  ],
});

describe("the real content", () => {
  it("is valid, with and without the template fixture", () => {
    expect(problems()).toEqual([]);
    expect(() => loadContent(copy.root)).not.toThrow();
  });

  it("doesn’t mind an empty folder that an archived lesson leaves behind", () => {
    mkdirSync(join(copy.root, "lessons/archived"));
    expect(problems()).toEqual([]);
  });

  it("asks for lesson.yaml in a folder that has files", () => {
    copy.write("lessons/half-done/index.mdx", "Text");
    expectProblem("lessons/half-done/lesson.yaml");
  });

  it("keeps the template fixture out unless it is asked for", () => {
    expect(loadContent(copy.root).lessons.has("template-check")).toBe(false);
    expect(loadContent(copy.root, { includeDev: true }).lessons.has("template-check")).toBe(true);
  });

  it("does not claim that a person did a second check", () => {
    const lessons = [...loadContent(copy.root).lessons.values()];
    expect(lessons.filter((lesson) => lesson.secondReview?.by === "person")).toEqual([]);
  });
});

describe("sources", () => {
  it("accepts a complete published lesson", () => {
    publishBuckets(copy);
    expect(problems()).toEqual([]);
  });

  it("refuses a written lesson without any source", () => {
    publishBuckets(copy);
    copy.edit(lessonFile, { claims: [], examples: [] });
    copy.write("lessons/buckets/index.mdx", "## No proof.\n");
    expectProblem("A written lesson needs at least one source");
  });

  it("refuses evidence that names a missing source", () => {
    publishBuckets(copy);
    copy.edit("claims/sample-claim.yaml", {
      evidence: [{ level: "source-verified", source: "gone", checkedOn: "2026-12-23" }],
    });
    expectProblem('unknown source "gone"');
  });

  it("refuses source-verified evidence without a source", () => {
    publishBuckets(copy);
    copy.edit("claims/sample-claim.yaml", { evidence: [{ level: "source-verified" }] });
    expectProblem("needs a source");
  });

  it.each(["main", "26.12.1", "137eb413"])("refuses %s in place of a full commit", (commit) => {
    publishBuckets(copy);
    copy.edit("sources/sample-source.yaml", { commit });
    expectProblem("never a branch or a tag");
  });

  it("refuses a source pinned to the commit of another release", () => {
    publishBuckets(copy);
    copy.edit("sources/sample-source.yaml", { commit: "a".repeat(40) });
    expectProblem("pinned to another commit");
  });

  it("refuses documented evidence that rests on code", () => {
    publishBuckets(copy);
    copy.edit("claims/sample-claim.yaml", {
      evidence: [{ level: "documented", source: "sample-source", checkedOn: "2026-12-23" }],
    });
    expectProblem('cannot rest on a source of kind "source-code"');
  });
});

describe("prerequisites", () => {
  it("refuses an unknown one", () => {
    copy.edit(lessonFile, { prerequisites: ["no-such-lesson"] });
    expectProblem('Unknown prerequisite "no-such-lesson"');
  });

  it("refuses a cycle", () => {
    copy.edit("lessons/databases-types-and-records/lesson.yaml", { prerequisites: ["buckets"] });
    expectProblem("Prerequisites form a cycle");
  });

  it("refuses one from a later level and one that is harder", () => {
    copy.edit(lessonFile, { prerequisites: ["the-files-of-a-database"] });
    expectProblem("belongs to a later level");
    expectProblem("is harder than this lesson");
  });
});

describe("the Tested label", () => {
  beforeEach(() => {
    publishBuckets(copy);
  });

  it("is refused without a recorded run", () => {
    copy.edit("claims/sample-claim.yaml", testedClaim());
    expectProblem("needs a recorded run");
  });

  it("is refused when the run does not exist", () => {
    copy.edit("claims/sample-claim.yaml", testedClaim("invented-run"));
    expectProblem('"invented-run" does not exist');
  });

  it("is accepted with a passing run of the same text", () => {
    copy.write("runs/sample-run.yaml", run());
    copy.edit("claims/sample-claim.yaml", testedClaim("sample-run"));
    expect(problems()).toEqual([]);
  });

  it.each([
    ["failed", { result: "fail" }, "did not pass"],
    ["used another release", { version: "25.1.1" }, "Ran on 25.1.1, and the site teaches"],
    ["belongs to an older text", { exampleHash: "0".repeat(64) }, "changed after run"],
  ])("is refused when the run %s", (_, change, message) => {
    copy.write("runs/sample-run.yaml", run(change));
    copy.edit("claims/sample-claim.yaml", testedClaim("sample-run"));
    expectProblem(message);
  });

  it("cannot rest on a run that the harness did not write", () => {
    copy.write("runs/sample-run.yaml", run({ writtenBy: "a person" }));
    expectProblem("writtenBy");
  });

  it("is needed for a number that is presented as measured", () => {
    copy.edit("claims/sample-claim.yaml", { kind: "measurement" });
    expectProblem("A measurement needs a recorded run");
  });
});

describe("lessons", () => {
  it("refuses a link to a place in the code that is not described", () => {
    publishBuckets(copy);
    copy.write(
      "lessons/buckets/index.mdx",
      '## A file.\n\nSee <SourceLink id="code-gone">open</SourceLink>.\n\n<Claim id="sample-claim" />\n\n<Example id="sample-example" />\n',
    );
    expectProblem('links to source "code-gone", which does not exist');
  });

  it("refuses a published lesson with a claim that has no evidence", () => {
    publishBuckets(copy);
    copy.edit("claims/sample-claim.yaml", {
      evidence: [{ level: "unverified" }],
    });
    expectProblem("On show, but a claim has no evidence");
  });

  it("refuses to publish without the second check, and accepts the same lesson in review", () => {
    publishBuckets(copy);
    copy.edit(lessonFile, { secondReview: null });
    expectProblem("A published lesson says who did its second check");
    copy.edit(lessonFile, { status: "in-review" });
    expect(problems()).toEqual([]);
  });

  it("wants the name of a person who did the second check", () => {
    publishBuckets(copy);
    copy.edit(lessonFile, { secondReview: { by: "person", on: "2026-12-23" } });
    expectProblem("secondReview");
  });

  it("holds a lesson in review to the rules of a published one", () => {
    publishBuckets(copy);
    copy.edit(lessonFile, { status: "in-review", secondReview: null, limits: [], selfCheck: [] });
    expectProblem("states its limits");
    expectProblem("two to five self-check questions");
  });

  it("refuses a hidden disagreement between docs and code", () => {
    publishBuckets(copy);
    copy.edit("claims/sample-claim.yaml", { docsDisagree: true });
    expectProblem("state what the docs say and what the code shows");
  });

  it("refuses a claim in the text that lesson.yaml does not list", () => {
    publishBuckets(copy);
    copy.write("lessons/buckets/index.mdx", '## Text.\n\n<Claim id="another-claim" />\n');
    expectProblem('uses claim "another-claim"');
  });

  it("refuses a planned lesson that claims evidence or has a text", () => {
    copy.write("lessons/to-come/lesson.yaml", { ...plannedLesson("to-come"), lastVerified: "2026-12-23" });
    copy.write("lessons/to-come/index.mdx", "Text.\n");
    expectProblem("A planned lesson cannot claim");
    expectProblem("A planned lesson has no text yet");
  });

  it("names the file and the field of a wrong value", () => {
    copy.edit(lessonFile, { audience: "expert" });
    expectProblem(`${lessonFile}: audience`);
  });

  it("refuses a lesson that no module lists", () => {
    copy.write("lessons/stray/lesson.yaml", readLesson("buckets").replace("id: buckets", "id: stray"));
    expectProblem('Lesson "stray" is not listed in any module');
  });
});

function readLesson(id: string): string {
  return readFileSync(join(copy.root, "lessons", id, "lesson.yaml"), "utf8");
}

describe("examples", () => {
  const example = "examples/sample-example.yaml";
  beforeEach(() => {
    publishBuckets(copy);
  });

  it("follow a known example and never themselves", () => {
    copy.edit(example, { after: "gone" });
    expectProblem('Runs after an unknown example "gone"');
    copy.edit(example, { after: "sample-example" });
    expectProblem("in a circle");
  });

  it("with steps for a person name the script that does the same", () => {
    copy.edit(example, { language: "steps" });
    expectProblem("Steps need a script");
  });
});

describe("growth by content alone", () => {
  it("numbers a new level, module and lesson from their place", () => {
    copy.write("lessons/a-new-lesson/lesson.yaml", plannedLesson("a-new-lesson"));
    copy.write("curriculum/levels/a-new-level.yaml", {
      id: "a-new-level",
      title: "A new level",
      outcome: "Grow",
      buildsOn: ["production"],
      completionCheck: "Done",
      modules: [{ id: "a-new-module", title: "A new module", lessons: ["a-new-lesson"] }],
    });
    const index = loadContent(resolve(import.meta.dirname, "../../../content")).index;
    copy.edit("curriculum/index.yaml", { levels: [...index.levels, "a-new-level"] });
    const level = buildCurriculum(loadContent(copy.root)).find((item) => item.id === "a-new-level");
    expect(level?.number).toBe("13");
    expect(level?.lessons.map((lesson) => lesson.number)).toEqual(["13.1.1"]);
  });
});
