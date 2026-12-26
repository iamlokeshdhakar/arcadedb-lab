import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { limits, portIsFree, sleep, terminal, TerminalProgram } from "./processes.ts";

/** The port of a default installation, so that a reader's commands run here word for word. */
export const port = 2480;

export interface StartOptions {
  /** More settings, such as "-Darcadedb.server.plugins=...". */
  settings?: string[];
  env?: Record<string, string>;
  /** Production mode has no Studio, so its line never comes. */
  studio?: boolean;
}

export interface Answer {
  status: number;
  body: Record<string, unknown> & { result?: unknown; detail?: string; error?: string; exception?: string };
}

/** A throwaway ArcadeDB on this machine only. */
export class LabServer {
  readonly home: string;
  private readonly password: string;
  private program: TerminalProgram | undefined;

  constructor(home: string, password: string) {
    this.home = home;
    this.password = password;
  }

  async start({ settings = [], env = {}, studio = true }: StartOptions = {}): Promise<void> {
    if (!(await portIsFree(port))) throw new Error(`Port ${port} is in use. Stop what runs there first`);
    const secret = join(dirname(this.home), "secret", "root");
    mkdirSync(dirname(secret), { recursive: true, mode: 0o700 });
    writeFileSync(secret, this.password, { mode: 0o600 });
    const command = [
      "bin/server.sh",
      "-Darcadedb.server.httpIncomingHost=127.0.0.1",
      `-Darcadedb.server.httpIncomingPort=${port}`,
      `-Darcadedb.server.rootPasswordPath=${secret}`,
      `-Darcadedb.command.timeout=${limits.commandTimeoutMs}`,
      ...settings,
    ].join(" ");
    // A blank value makes sure that no remote control port opens.
    this.program = new TerminalProgram(command, this.home, terminal({ ARCADEDB_JMX: " ", ...env }));
    try {
      await this.program.waitFor(
        studio ? "Studio web tool available at" : "ArcadeDB Server started in",
        0,
        45,
      );
      await this.ready();
    } finally {
      rmSync(dirname(secret), { recursive: true, force: true });
    }
  }

  private async ready() {
    for (let attempt = 0; attempt < 100; attempt++) {
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/ready`).catch(() => null);
      if (response?.status === 204) return;
      await sleep(100);
    }
    throw new Error("The server did not become ready");
  }

  get output(): string {
    return this.program?.output ?? "";
  }

  async stop(): Promise<string> {
    const output = (await this.program?.interrupt()) ?? "";
    this.program = undefined;
    return output;
  }

  kill() {
    this.program?.kill();
  }

  /** The number of the server's own process, not of the terminal around it. */
  get pid(): number {
    return Number(readFileSync(join(this.home, "bin/arcadedb.pid"), "utf8"));
  }

  /** Ends the process at once, as `kill -9` does. It gets no chance to finish anything. */
  async crash() {
    process.kill(this.pid, "SIGKILL");
    for (let attempt = 0; attempt < 100 && !(await portIsFree(port)); attempt++) await sleep(100);
    this.program = undefined;
  }

  async request(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<Answer & { headers: Headers }> {
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/${path}`, {
      method,
      headers: {
        authorization: `Basic ${Buffer.from(`root:${this.password}`).toString("base64")}`,
        ...(body !== undefined && { "content-type": "application/json" }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(limits.stepSeconds * 1000),
    });
    const text = await response.text();
    return {
      status: response.status,
      headers: response.headers,
      body: text ? (JSON.parse(text) as Answer["body"]) : {},
    };
  }

  /** Creates the database unless it is there. */
  async database(name: string) {
    const { body } = await this.request("GET", `exists/${name}`);
    if (body.result === true) return;
    const answer = await this.request("POST", "server", { command: `create database ${name}` });
    if (answer.status !== 200) throw new Error(`Could not create ${name}: ${JSON.stringify(answer.body)}`);
  }

  command(database: string, language: string, command: string, headers?: Record<string, string>) {
    return this.request("POST", `command/${database}`, { language, command }, headers);
  }

  /** Runs a statement that must work, and returns its rows. */
  async rows(database: string, command: string, language = "sql"): Promise<Record<string, unknown>[]> {
    const { status, body } = await this.command(database, language, command);
    if (status !== 200) throw new Error(`${command}\n${JSON.stringify(body)}`);
    return body.result as Record<string, unknown>[];
  }
}
