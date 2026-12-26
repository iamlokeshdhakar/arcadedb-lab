import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { exampleText, type Example, type Version } from "@lab/content-schema";
import { releaseArchive, unpack } from "./archive.ts";
import { matchesRows, matchesText, withoutSecrets } from "./compare.ts";
import { runJava } from "./java.ts";
import { limits, portIsFree, Shell, terminal, TerminalProgram } from "./processes.ts";
import { LabServer, port } from "./server.ts";
import type { Script } from "./script.ts";
import { closeStudio } from "./studio.ts";

export interface Outcome {
  example: Example;
  passed: boolean;
  output: string;
  startedAt: string;
  endedAt: string;
  scriptHash?: string;
}

const scripts = join(import.meta.dirname, "../scripts");
export const scriptFile = (name: string) => join(scripts, `${name}.ts`);
export const scriptHash = (name: string) =>
  createHash("sha256")
    .update(readFileSync(scriptFile(name)))
    .digest("hex");

/** Statements end with a semicolon at the end of a line. */
export const statementsOf = (text: string): string[] =>
  text
    .replace(/^\s*--.*$/gm, "")
    .split(/;[ \t]*(?:\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);

/** The name that ArcadeDB knows each language by. */
const engine = {
  sql: "sql",
  sqlscript: "sqlscript",
  cypher: "opencypher",
  gremlin: "gremlin",
  graphql: "graphql",
  mongo: "mongo",
  redis: "redis",
} as const;
type Engine = keyof typeof engine;
/** Only SQL and Cypher examples may hold several statements. */
const single = new Set<Engine>(["sqlscript", "gremlin", "graphql", "mongo", "redis"]);
const hasEngine = (language: string): language is Engine => language in engine;

/** Examples that follow each other, from a clean start to a clean end. */
export async function runSession(examples: Example[], version: Version) {
  const folder = mkdtempSync(join(tmpdir(), "lab-run-"));
  const password = randomBytes(18).toString("base64url");
  const hide = (text: string) => withoutSecrets(text, password, folder);
  const servers: LabServer[] = [];
  const outcomes: Outcome[] = [];
  let server: LabServer | undefined;
  let program: TerminalProgram | undefined;
  let shell: Shell | undefined;

  const install = async () => {
    const into = join(folder, `server-${servers.length}`);
    const created = new LabServer(unpack(await releaseArchive(version), into), password);
    servers.push(created);
    return created;
  };

  const run = async (example: Example): Promise<string> => {
    const { setup, statement, expected } = exampleText(example, version.id);
    const check = (output: string) => {
      if (expected !== undefined && !matchesText(output, expected)) {
        throw new Error(`Expected:\n${expected}\nCame back:\n${output}`);
      }
      return output;
    };

    if (example.script) {
      const module = (await import(pathToFileURL(scriptFile(example.script)).href)) as { default: Script };
      return check(
        await module.default({
          version: version.id,
          server,
          program,
          password,
          folder,
          install,
        }),
      );
    }
    if (example.language === "bash") {
      shell ??= new Shell(server?.home ?? folder, terminal());
      if (setup) await shell.run(setup);
      const typed = (answer: string) => answer.replaceAll("{{password}}", password);
      if (!example.keepsRunning) {
        return check(await shell.run(statement, example.answers.map(typed), limits.commandSeconds));
      }
      if (!(await portIsFree(port))) throw new Error(`Port ${port} is in use`);
      const cwd = (await shell.run("pwd")).trim();
      program = new TerminalProgram(statement, cwd, terminal());
      let at = 0;
      for (const { prompt, answer } of example.keepsRunning.answers) {
        at = await program.waitFor(prompt, at);
        program.type(`${typed(answer)}\n`);
      }
      await program.waitFor(example.keepsRunning.until);
      return check(program.output);
    }
    if (example.language === "java") {
      if (!server) throw new Error("Java code needs an installation");
      return check(runJava(server.home, folder, statementsOf(setup ?? ""), statement));
    }
    if (hasEngine(example.language)) {
      if (!server) throw new Error("A statement needs a server");
      const database = example.database ?? "Travel";
      await server.database(database);
      for (const line of statementsOf(setup ?? "")) await server.rows(database, line);
      const parts = single.has(example.language) ? [statement.trim()] : statementsOf(statement);
      const last = parts.pop() ?? "";
      for (const part of parts) await server.rows(database, part, engine[example.language]);
      const { status, body } = await server.command(database, engine[example.language], last);
      if (example.outcome === "error") {
        if (status < 400) throw new Error(`It should fail, but it answered ${status}`);
        return `HTTP ${status}\n${check(body.detail ?? body.error ?? "")}`;
      }
      if (status !== 200) throw new Error(`HTTP ${status}\n${JSON.stringify(body)}`);
      // A plan comes back as text beside an empty result.
      if (typeof body.explain === "string") return check(body.explain);
      const output = JSON.stringify(body.result ?? body, null, 2);
      if (expected !== undefined && !matchesRows(body.result, expected)) {
        throw new Error(`Expected:\n${expected}\nCame back:\n${output}`);
      }
      return output;
    }
    throw new Error(`The harness cannot run "${example.language}" yet`);
  };

  try {
    if (examples[0]?.needs === "server") {
      server = await install();
      const { settings } = examples[0];
      await server.start({ settings, studio: !settings.includes("-Darcadedb.server.mode=production") });
    }
    for (const example of examples) {
      const startedAt = new Date().toISOString();
      let output: string;
      let passed = true;
      try {
        output = await run(example);
      } catch (error) {
        passed = false;
        output = (error as Error).message;
      }
      outcomes.push({
        example,
        passed,
        output: hide(output),
        startedAt,
        endedAt: new Date().toISOString(),
        ...(example.script && { scriptHash: scriptHash(example.script) }),
      });
      // What follows builds on this one, so its result would mean nothing.
      if (!passed) break;
    }
  } finally {
    await closeStudio();
    shell?.close();
    program?.kill();
    for (const started of servers) {
      await started.stop().catch(() => "");
      started.kill();
    }
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  return outcomes;
}

export const settingsOfRuns = {
  "arcadedb.server.httpIncomingHost": "127.0.0.1",
  "arcadedb.server.httpIncomingPort": port,
  "arcadedb.server.mode": "development",
  "arcadedb.command.timeout": limits.commandTimeoutMs,
  heap: limits.heap,
};
