/**
 * Runs real production builds on broken and on extended content.
 * Each broken copy must stop the build and name the problem. The extended one must
 * finish, without the template fixture that belongs to development.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { ContentCopy, lessonFile, publishBuckets } from "../../../packages/content-schema/test/fixture.ts";

const web = resolve(import.meta.dirname, "..");

interface Case {
  name: string;
  change: (copy: ContentCopy) => void;
  /** Text the failed build must print, or a page the finished build must hold. */
  fails?: string;
  builds?: { page: string; text: string };
}

const cases: Case[] = [
  {
    name: "a lesson without a source",
    change: (copy) => {
      publishBuckets(copy);
      copy.edit(lessonFile, { claims: [], examples: [] });
      copy.write("lessons/buckets/index.mdx", "## No proof.\n");
    },
    fails: "A written lesson needs at least one source",
  },
  {
    name: "an unknown prerequisite",
    change: (copy) => {
      copy.edit(lessonFile, { prerequisites: ["no-such-lesson"] });
    },
    fails: 'Unknown prerequisite "no-such-lesson"',
  },
  {
    name: "a Tested label without a run",
    change: (copy) => {
      publishBuckets(copy);
      copy.edit("claims/sample-claim.yaml", { evidence: [{ level: "tested" }] });
    },
    fails: "needs a recorded run",
  },
  {
    name: "a new level, module and published lesson, by content alone",
    change: (copy) => {
      publishBuckets(copy);
      const index = readFileSync(join(copy.root, "curriculum/index.yaml"), "utf8");
      copy.write("curriculum/index.yaml", index.replace("tracks:", "  - a-new-level\ntracks:"));
      const lesson = readFileSync(join(copy.root, lessonFile), "utf8");
      copy.write(
        "lessons/a-new-lesson/lesson.yaml",
        lesson.replace("id: buckets", "id: a-new-lesson").replace("title: Buckets", "title: A new lesson"),
      );
      copy.write("lessons/a-new-lesson/index.mdx", '## It works.\n\n<Claim id="sample-claim" />\n');
      copy.write("curriculum/levels/a-new-level.yaml", {
        id: "a-new-level",
        title: "A new level",
        outcome: "Grow",
        buildsOn: ["production"],
        completionCheck: "Done.",
        modules: [{ id: "a-new-module", title: "A new module", lessons: ["a-new-lesson"] }],
      });
    },
    builds: { page: "learn/a-new-level/a-new-lesson.html", text: "It works." },
  },
];

function build(contentDir: string, distDir: string): Promise<{ code: number | null; output: string }> {
  return new Promise((done) => {
    const child = spawn("pnpm", ["exec", "next", "build"], {
      cwd: web,
      env: { ...process.env, CONTENT_DIR: contentDir, LAB_DIST_DIR: distDir, NEXT_TELEMETRY_DISABLED: "1" },
    });
    let output = "";
    const collect = (chunk: Buffer) => (output += chunk.toString());
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.on("close", (code) => {
      done({ code, output });
    });
  });
}

async function check({ name, change, fails, builds }: Case, index: number): Promise<boolean> {
  const copy = new ContentCopy();
  const distDir = `.next-check-${index}`;
  try {
    change(copy);
    const { code, output } = await build(copy.root, distDir);
    const page = builds ? join(web, distDir, "server/app", builds.page) : "";
    const passed = fails
      ? code !== 0 && output.includes(fails)
      : code === 0 &&
        !existsSync(join(web, distDir, "server/app/dev/template-check.html")) &&
        existsSync(page) &&
        readFileSync(page, "utf8").includes(builds?.text ?? "");
    console.log(`${passed ? "ok  " : "FAIL"} ${name}: the build ${code === 0 ? "finished" : "stopped"}`);
    if (!passed) console.log(output.slice(-3000));
    return passed;
  } finally {
    copy.remove();
    rmSync(join(web, distDir), { recursive: true, force: true });
  }
}

// Two at a time keeps a small machine responsive.
const results: boolean[] = [];
for (let at = 0; at < cases.length; at += 2) {
  results.push(
    ...(await Promise.all(cases.slice(at, at + 2).map((item, offset) => check(item, at + offset)))),
  );
}
process.exitCode = results.every(Boolean) ? 0 : 1;
