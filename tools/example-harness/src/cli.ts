/**
 * Runs the examples of the lessons on real ArcadeDB servers and records the results.
 *
 *   pnpm examples                         every example, on the release that content/version.yaml names
 *   pnpm examples --only start-a-server   one example, with everything that comes before it
 *   pnpm examples --check                 runs nothing, only says which runs are missing or old
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, platform, release, totalmem } from "node:os";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { stringify } from "yaml";
import { exampleState, type Run, type Version } from "@lab/content-schema";
import { exampleHash, loadContent } from "@lab/content-schema/node";
import { sessionsOf } from "./plan.ts";
import { terminal } from "./processes.ts";
import { runSession, scriptHash, settingsOfRuns } from "./session.ts";

const { values } = parseArgs({
  options: {
    only: { type: "string", multiple: true },
    check: { type: "boolean", default: false },
  },
});
const root = resolve(import.meta.dirname, "../../..", process.env.CONTENT_DIR ?? "content");
// Broken references are for `pnpm check:content`. Old runs are the reason to be here.
const content = loadContent(root, { rules: false });
const { version } = content;

if (values.check) check();
else await record();

/** Every example that can run must have a passing run of the same text and the same script. */
function check() {
  const problems = [...content.examples.values()]
    .filter((example) => !example.notRun)
    .flatMap((example) => {
      const hash = exampleHash(example, version.id, content.examples);
      const result = exampleState(example, hash, content.runs.values(), version.id);
      if (result.state !== "tested") return [`${example.id}: ${result.state}`];
      const old = example.script && result.run.scriptHash !== scriptHash(example.script);
      return old ? [`${example.id}: its script changed after the run`] : [];
    });
  if (problems.length > 0) {
    console.error(problems.map((problem) => `  - ${problem}`).join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`${content.runs.size} recorded runs match the examples and scripts of today.`);
  }
}

async function record() {
  const java = javaVersion();
  let failed = 0;
  mkdirSync(join(root, "runs"), { recursive: true });
  for (const session of sessionsOf(content.examples)) {
    if (values.only && !session.some((example) => values.only?.includes(example.id))) continue;
    for (const outcome of await runSession(session, version)) {
      const { example, passed, output, scriptHash, startedAt, endedAt } = outcome;
      console.log(`${passed ? "ok  " : "FAIL"} ${example.id}`);
      if (!passed) {
        failed++;
        console.log(output.replace(/^/gm, "       "));
      }
      write({
        id: example.id,
        writtenBy: "example-harness",
        example: example.id,
        exampleHash: exampleHash(example, version.id, content.examples),
        ...(scriptHash && { scriptHash }),
        version: version.id,
        build: buildOf(version),
        java,
        settings: settingsOfRuns,
        machine: `${platform()} ${release()}, ${cpus().length} CPUs, ${Math.round(totalmem() / 2 ** 30)} GB`,
        startedAt,
        endedAt,
        result: passed ? "pass" : "fail",
        output: output.length > 4000 ? `${output.slice(0, 4000)}\n[cut]` : output,
      });
    }
  }
  if (failed > 0) {
    console.error(`${failed} example(s) failed.`);
    process.exitCode = 1;
  }
}

function buildOf(version: Version): Run["build"] {
  return { kind: "release-archive", name: basename(version.archive.url), sha256: version.archive.sha256 };
}

function javaVersion(): string {
  const { stderr } = spawnSync("java", ["-version"], { encoding: "utf8", env: terminal() });
  const [first = "", , third = ""] = stderr.split("\n");
  return `${first.trim()}, ${third.trim()}`;
}

function write(run: Run) {
  const note = "# Written by the example harness. Do not edit: run `pnpm examples` instead.\n";
  writeFileSync(join(root, "runs", `${run.id}.yaml`), note + stringify(run, { lineWidth: 110 }));
}
