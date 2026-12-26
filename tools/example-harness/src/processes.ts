import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { plainOutput } from "./compare.ts";

export { sleep };

/** Limits for every ArcadeDB that the harness starts. */
export const limits = {
  heap: "-Xms256M -Xmx1G",
  stepSeconds: 60,
  commandSeconds: 300,
  commandTimeoutMs: 10_000,
};

/** The environment of a reader's terminal, without what belongs to the machine that runs the tests. */
export function terminal(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const foreign = (name: string) =>
    name.startsWith("npm_") || name === "NODE_OPTIONS" || name === "JAVA_TOOL_OPTIONS";
  const own = Object.entries(process.env).filter(([name]) => !foreign(name));
  return { ...Object.fromEntries(own), ARCADEDB_OPTS_MEMORY: limits.heap, ...extra };
}

/** Fails early when something else already answers on the port. */
export function portIsFree(port: number): Promise<boolean> {
  return new Promise((done) => {
    const probe = createServer();
    probe.once("error", () => done(false));
    probe.listen(port, "127.0.0.1", () => probe.close(() => done(true)));
  });
}

/** A program in a terminal of its own, as a reader would start it. It needs `script` from util-linux. */
export class TerminalProgram {
  private raw = "";
  private readonly child: ChildProcess;
  private exited = false;

  constructor(command: string, cwd: string, env: NodeJS.ProcessEnv) {
    this.child = spawn("script", ["-qfec", command, "/dev/null"], { cwd, env, detached: true });
    const collect = (chunk: Buffer) => (this.raw += chunk.toString());
    this.child.stdout?.on("data", collect);
    this.child.stderr?.on("data", collect);
    this.child.on("exit", () => (this.exited = true));
  }

  get output(): string {
    return plainOutput(this.raw);
  }

  /** Waits for a text that appears after the given position, and returns where the output ends. */
  async waitFor(text: string, from = 0, seconds = limits.stepSeconds): Promise<number> {
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) {
      if (this.output.slice(from).includes(text)) return this.output.length;
      if (this.exited) break;
      await sleep(50);
    }
    throw new Error(`"${text}" did not appear. The program printed:\n${this.output.slice(-1500)}`);
  }

  type(text: string) {
    this.child.stdin?.write(text);
  }

  /** Ctrl+C, and then the time to stop in good order. */
  async interrupt(seconds = 30): Promise<string> {
    const from = this.output.length;
    this.type("\u0003");
    const end = Date.now() + seconds * 1000;
    while (!this.exited && Date.now() < end) await sleep(50);
    if (!this.exited) this.kill();
    return this.output.slice(from);
  }

  kill() {
    this.signal("SIGKILL");
  }

  /** `script` stops itself when the program in it is frozen, so it has to be woken too. */
  wake() {
    this.signal("SIGCONT");
  }

  private signal(name: NodeJS.Signals) {
    if (this.exited || !this.child.pid) return;
    try {
      process.kill(-this.child.pid, name);
    } catch {
      // It ended in the meantime.
    }
  }
}

/** One shell that stays open, so that `cd` and variables last from example to example. */
export class Shell {
  private output = "";
  private readonly child: ChildProcess;
  private count = 0;

  constructor(cwd: string, env: NodeJS.ProcessEnv) {
    this.child = spawn("bash", ["--noprofile", "--norc"], { cwd, env, detached: true });
    const collect = (chunk: Buffer) => (this.output += chunk.toString());
    this.child.stdout?.on("data", collect);
    this.child.stderr?.on("data", collect);
  }

  /** Runs a text and returns what it printed. Answers follow it, as if typed. */
  async run(text: string, answers: string[] = [], seconds = limits.stepSeconds): Promise<string> {
    const mark = `__lab_${++this.count}__`;
    const from = this.output.length;
    const typed = [text.trimEnd(), ...answers].join("\n");
    this.child.stdin?.write(`${typed}\nprintf '\\n%s\\n' '${mark}'\n`);
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) {
      const at = this.output.indexOf(`\n${mark}\n`, from);
      if (at >= 0) return plainOutput(this.output.slice(from, at));
      await sleep(20);
    }
    throw new Error(`No end after ${seconds} seconds. So far:\n${this.output.slice(from).slice(-1500)}`);
  }

  close() {
    if (!this.child.pid) return;
    try {
      process.kill(-this.child.pid, "SIGKILL");
    } catch {
      // It ended in the meantime.
    }
  }
}
