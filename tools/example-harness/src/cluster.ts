import { cpSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { limits, portIsFree, sleep, terminal, TerminalProgram } from "./processes.ts";
import type { ScriptContext } from "./script.ts";
import type { Answer } from "./server.ts";

export interface Peer {
  id: string;
  role: string;
}
export interface ClusterState {
  leaderId: string | null;
  peers: Peer[];
  [key: string]: unknown;
}
type Reply = Answer & { headers: Headers };

/** One node. Its ports follow from its number: node 1 has 2480 for HTTP and 2434 for the cluster. */
export class Node {
  readonly number: number;
  readonly home: string;
  private readonly password: string;
  private readonly secret: string;
  private program: TerminalProgram | undefined;

  constructor(number: number, home: string, password: string, secret: string) {
    this.number = number;
    this.home = home;
    this.password = password;
    this.secret = secret;
  }

  get name() {
    return `node${this.number}`;
  }
  get port() {
    return 2479 + this.number;
  }
  /** How the cluster calls this node. */
  get id() {
    return `127.0.0.1_${2433 + this.number}`;
  }
  get address() {
    return `127.0.0.1:${2433 + this.number}:${this.port}`;
  }
  get output() {
    return this.program?.output ?? "";
  }

  /** Starts the process and returns at once. A node is ready only when the cluster has a leader. */
  async start(list: string, settings: string[] = []) {
    if (!(await portIsFree(this.port))) throw new Error(`Port ${this.port} is in use`);
    const command = [
      "bin/server.sh",
      `-Darcadedb.server.name=${this.name}`,
      "-Darcadedb.server.httpIncomingHost=127.0.0.1",
      `-Darcadedb.server.httpIncomingPort=${this.port}`,
      `-Darcadedb.server.rootPasswordPath=${this.secret}`,
      "-Darcadedb.ha.enabled=true",
      "-Darcadedb.server.readinessRequiresHA=true",
      `-Darcadedb.ha.raftPort=${2433 + this.number}`,
      `-Darcadedb.ha.serverList=${list}`,
      ...settings,
    ].join(" ");
    const env = { ARCADEDB_JMX: " ", ARCADEDB_HOME: this.home, ARCADEDB_OPTS_MEMORY: "-Xms128M -Xmx512M" };
    this.program = new TerminalProgram(command, this.home, terminal(env));
  }

  async request(
    method: "GET" | "POST" | "DELETE",
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
    seconds = limits.stepSeconds,
  ): Promise<Reply> {
    const response = await fetch(`http://127.0.0.1:${this.port}/api/v1/${path}`, {
      method,
      headers: {
        authorization: `Basic ${Buffer.from(`root:${this.password}`).toString("base64")}`,
        ...(body !== undefined && { "content-type": "application/json" }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(seconds * 1000),
    });
    const text = await response.text();
    return {
      status: response.status,
      headers: response.headers,
      body: text ? (JSON.parse(text) as Reply["body"]) : {},
    };
  }

  sql(command: string, { database = "Shop", headers = {}, seconds = limits.stepSeconds } = {}) {
    const reads = /^SELECT/i.test(command);
    const path = `${reads ? "query" : "command"}/${database}`;
    return this.request("POST", path, { language: "sql", command }, headers, seconds);
  }

  async ready(): Promise<boolean> {
    const answer = await fetch(`http://127.0.0.1:${this.port}/api/v1/ready`, {
      signal: AbortSignal.timeout(2000),
    }).catch(() => undefined);
    return answer?.status === 204;
  }

  async state(): Promise<ClusterState> {
    return (await this.request("GET", "cluster", undefined, {}, 5)).body as unknown as ClusterState;
  }

  private get pid() {
    return Number(readFileSync(join(this.home, "bin/arcadedb.pid"), "utf8"));
  }
  /** Ctrl+C. */
  async stop() {
    await this.program?.interrupt();
    this.program = undefined;
  }
  /** As `kill -9`. */
  crash() {
    process.kill(this.pid, "SIGKILL");
  }
  /** Freezes the process: it is there, but it says nothing. For the others, it looks as if the network was cut. */
  freeze() {
    process.kill(this.pid, "SIGSTOP");
  }
  thaw() {
    process.kill(this.pid, "SIGCONT");
    this.program?.wake();
  }
  async gone() {
    for (let attempt = 0; attempt < 200 && !(await portIsFree(this.port)); attempt++) await sleep(50);
  }
  kill() {
    if (!this.program) return;
    try {
      this.thaw();
    } catch {
      // It has ended.
    }
    this.program.kill();
  }
}

/** Waits until something is true, and returns how many seconds it took. */
export async function until(what: string, test: () => Promise<boolean>, seconds = 60): Promise<number> {
  const start = performance.now();
  while (performance.now() - start < seconds * 1000) {
    if (await test().catch(() => false)) return (performance.now() - start) / 1000;
    await sleep(50);
  }
  throw new Error(`Waited ${seconds} seconds in vain: ${what}`);
}

export class Cluster {
  readonly nodes: Node[] = [];
  list = "";
  private readonly context: ScriptContext;
  private release = "";
  constructor(context: ScriptContext) {
    this.context = context;
  }

  /** Prepares a node in a folder of its own. All nodes share the libraries of one installation. */
  async add(): Promise<Node> {
    this.release ||= (await this.context.install()).home;
    const { folder, password } = this.context;
    const number = this.nodes.length + 1;
    const home = join(folder, `node${number}`);
    mkdirSync(home);
    for (const part of ["bin", "config"])
      cpSync(join(this.release, part), join(home, part), { recursive: true });
    symlinkSync(join(this.release, "lib"), join(home, "lib"));
    const secret = join(folder, "root-password");
    writeFileSync(secret, password, { mode: 0o600 });
    const node = new Node(number, home, password, secret);
    this.nodes.push(node);
    return node;
  }

  async leader(among = this.nodes): Promise<Node> {
    let found: Node | undefined;
    await until("a leader", async () => {
      for (const node of among) {
        const state = await node.state().catch(() => undefined);
        found = among.find(({ id }) => id === state?.leaderId);
        if (found && (await found.ready())) return true;
      }
      return false;
    });
    if (!found) throw new Error("No leader");
    return found;
  }

  /** The nodes, with the leader first. */
  async sorted(): Promise<[Node, ...Node[]]> {
    const leader = await this.leader();
    return [leader, ...this.nodes.filter((node) => node !== leader)];
  }

  /** Ends every process and waits for it, because the folder is removed next. */
  async end() {
    for (const node of this.nodes) node.kill();
    for (const node of this.nodes) await node.gone();
  }
}

/** Three nodes on this computer that have formed a cluster and hold the database Shop. */
export async function withCluster(
  context: ScriptContext,
  work: (cluster: Cluster) => Promise<string>,
  { size = 3, settings = [] as string[] } = {},
): Promise<string> {
  const cluster = new Cluster(context);
  try {
    for (let i = 0; i < size; i++) await cluster.add();
    cluster.list = cluster.nodes.map((node) => `${node.name}@${node.address}`).join();
    for (const node of cluster.nodes) await node.start(cluster.list, settings);
    await until("all nodes are ready", async () =>
      (await Promise.all(cluster.nodes.map((node) => node.ready()))).every(Boolean),
    );
    const leader = await cluster.leader();
    const made = await leader.request("POST", "server", { command: "create database Shop" });
    if (made.status !== 200) throw new Error(JSON.stringify(made.body));
    const type = await leader.sql("CREATE DOCUMENT TYPE Purchase");
    if (type.status !== 200) throw new Error(JSON.stringify(type.body));
    await until("Shop is on every node", async () => {
      const seen = await Promise.all(
        cluster.nodes.map((node) => node.sql("SELECT count(*) AS n FROM Purchase")),
      );
      return seen.every(({ status }) => status === 200);
    });
    return await work(cluster);
  } finally {
    await cluster.end();
  }
}
