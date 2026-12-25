/**
 * Plays the scenarios of the Cluster Simulator on three real servers, and keeps what those answered. No learner can
 * reach this. It is for whoever maintains the lab, and needs Linux, root and iptables, because it takes the network
 * away from a server that goes on running:
 *
 *   pnpm labs:record cluster-simulator
 */
import { execFile, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { dirname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import {
  serverNames,
  type ClusterEvent,
  type Compared,
  type Quorum,
  type Reply,
  type Scenario,
  type ServerName,
} from "@lab/lab-schema";
import { comparedFile, scenarioHash } from "@lab/lab-schema/node";
import { content, image, version } from "./content.ts";
import { PipeAgent } from "./pipe.ts";

const start = promisify(execFile);
const run = async (program: string, ...args: string[]) => (await start(program, args)).stdout.trim();
const docker = (...args: string[]) => run("docker", ...args);

/** A client gives up later than any limit of ArcadeDB in these scenarios. */
const patienceMs = 45_000;
const pairs = 100;

type Real = Compared["answers"][number];

class Servers {
  private readonly prefix = `arcadedb-lab-cluster-${randomBytes(4).toString("hex")}`;
  private readonly password = randomBytes(18).toString("base64url");
  /** A is whoever leads first. */
  private readonly names = new Map<ServerName, string>();
  private orders = 0;
  private bookmark = "";
  build = "";

  async open(quorum: Quorum) {
    // No way out of this network, and no port on this computer.
    await docker("network", "create", "--internal", this.prefix);
    const hosts = serverNames.map((_, at) => `${this.prefix}-${at}`);
    const settings = [
      `-Darcadedb.server.rootPassword=${this.password}`,
      "-Darcadedb.ha.enabled=true",
      `-Darcadedb.ha.quorum=${quorum}`,
      `-Darcadedb.ha.serverList=${hosts.map((host) => `${host}:2434:2480`).join(",")}`,
      "-Darcadedb.server.httpIncomingHost=0.0.0.0",
      "-Darcadedb.server.httpIncomingPort=2480",
    ];
    await Promise.all(
      hosts.map((host) =>
        docker(
          ...[
            "run",
            "--detach",
            "--pull",
            "never",
            "--name",
            host,
            "--hostname",
            host,
            "--network",
            this.prefix,
          ],
          ...["--env", `ARCADEDB_SETTINGS=-Darcadedb.server.name=${host} ${settings.join(" ")}`],
          ...[
            "--env",
            "ARCADEDB_OPTS_MEMORY=-Xms128m -Xmx400m",
            "--env",
            "ARCADEDB_OPTS_GC=-XX:+UseSerialGC",
          ],
          image.name,
        ),
      ),
    );
    const leader = await this.until(async () => {
      for (const host of hosts) {
        const { body } = await this.send(host, "GET", "cluster");
        if (body?.isLeader === true && body.leaderReady === true) return host;
      }
      return null;
    });
    const others = hosts.filter((host) => host !== leader);
    for (const [at, host] of [leader, ...others].entries())
      this.names.set(serverNames[at] as ServerName, host);
    this.build = String((await this.send(leader, "GET", "server?mode=basic")).body?.version ?? "");
    if (!this.build.startsWith(`${version} `)) throw new Error(`The image holds ${this.build}`);
    await this.send(leader, "POST", "server", { command: "create database lab" });
    for (const type of ["Purchase", "Probe"])
      await this.send(leader, "POST", "command/lab", {
        language: "sql",
        command: `CREATE DOCUMENT TYPE ${type}`,
      });
    await this.play({ do: "write", at: "A" });
    for (const name of serverNames) await this.caughtUp(name);
  }

  private async until<T>(look: () => Promise<T | null>, seconds = 120): Promise<T> {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(250)) {
      const found = await look().catch(() => null);
      if (found !== null) return found;
    }
    throw new Error("The servers took too long");
  }

  private readonly agents = new Map<string, PipeAgent>();

  private send(host: string, method: "GET" | "POST", path: string, body?: unknown, headers = {}) {
    const agent =
      this.agents.get(host) ??
      new PipeAgent(() => spawn("docker", ["exec", "-i", host, "nc", "127.0.0.1", "2480"]));
    this.agents.set(host, agent);
    const data = body === undefined ? "" : JSON.stringify(body);
    return new Promise<{ status: number | null; body: Record<string, unknown> | null; index: string }>(
      (done) => {
        const none = () => done({ status: null, body: null, index: "" });
        const call = request({
          ...{ agent, method, path: `/api/v1/${path}` },
          headers: {
            host: "127.0.0.1",
            authorization: `Basic ${Buffer.from(`root:${this.password}`).toString("base64")}`,
            ...(data && { "content-type": "application/json", "content-length": Buffer.byteLength(data) }),
            ...headers,
          },
        });
        const timer = setTimeout(() => call.destroy(), patienceMs);
        call.on("error", none);
        call.on("close", () => clearTimeout(timer));
        call.on("response", (response) => {
          const chunks: Buffer[] = [];
          response.on("data", (chunk: Buffer) => chunks.push(chunk));
          response.on("error", none);
          response.on("end", () =>
            done({
              status: response.statusCode ?? null,
              body: JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as Record<string, unknown>,
              index: String(response.headers["x-arcadedb-commit-index"] ?? ""),
            }),
          );
        });
        call.end(data);
      },
    );
  }

  private host(name: ServerName) {
    return this.names.get(name) as string;
  }

  private store(name: ServerName, type = "Purchase", number = 0) {
    const command = `INSERT INTO ${type} SET number = ${number}`;
    return this.send(this.host(name), "POST", "command/lab", { language: "sql", command });
  }

  private find(name: ServerName, level: string, type = "Purchase", after = this.bookmark) {
    const headers = {
      ...(level === "linearizable" && { "x-arcadedb-read-consistency": level }),
      ...(level === "after" && { "x-arcadedb-read-after": after }),
    };
    const command = `SELECT number FROM ${type} ORDER BY number`;
    return this.send(this.host(name), "POST", "query/lab", { language: "sql", command }, headers);
  }

  private caughtUp(name: ServerName) {
    return this.until(async () => ((await this.find(name, "linearizable")).status === 200 ? true : null));
  }

  private async inNetworkOf(name: ServerName, ...rule: string[]) {
    const process = await docker("inspect", "--format", "{{.State.Pid}}", this.host(name));
    await run("nsenter", "--target", process, "--net", "iptables", ...rule);
  }

  /** How many of a hundred plain reads miss the write that came right before them. */
  async misses(writer: ServerName, reader: ServerName) {
    let missed = 0;
    for (let count = 1; count <= pairs; count++) {
      await this.store(writer, "Probe", count);
      const { body } = await this.find(reader, "plain", "Probe");
      if ((body?.result as unknown[]).length < count) missed++;
    }
    return missed;
  }

  async play(event: ClusterEvent): Promise<Real> {
    const from = Date.now();
    const answer = (status: number | null, orders?: number[]): NonNullable<Real> => ({
      status: status as Reply["status"],
      seconds: Math.round((Date.now() - from) / 100) / 10,
      ...(orders && { orders }),
    });
    switch (event.do) {
      case "write": {
        const { status, index } = await this.store(event.at, "Purchase", this.orders + 1);
        if (status !== 503) this.orders += 1;
        if (status === 200) this.bookmark = index;
        return answer(status);
      }
      case "write-and-die": {
        // Every answer of the leader over HTTP is lost on its way, and only that.
        const rule = ["OUTPUT", "-p", "tcp", "--sport", "2480", "-m", "length", "--length", "100:65535"];
        await this.inNetworkOf("A", "-A", ...rule, "-j", "DROP");
        const asked = this.store("A", "Purchase", ++this.orders);
        await this.until(async () => {
          const { body } = await this.find("B", "plain");
          return (body?.result as unknown[]).length === this.orders ? true : null;
        });
        await docker("kill", "--signal", "KILL", this.host("A"));
        return answer((await asked).status);
      }
      case "read": {
        const { status, body } = await this.find(event.at, event.level);
        const rows = status === 200 ? (body?.result as { number: number }[]) : null;
        return answer(
          status,
          rows?.map(({ number }) => number),
        );
      }
      case "stop":
        await docker("kill", "--signal", "KILL", this.host(event.at));
        return null;
      case "cut":
        for (const [chain, way] of [
          ["INPUT", "-i"],
          ["OUTPUT", "-o"],
        ] as const)
          await this.inNetworkOf(event.at, "-A", chain, "!", way, "lo", "-j", "DROP");
        return null;
      case "start":
      case "join":
        if (event.do === "start") await docker("start", this.host(event.at));
        else await this.inNetworkOf(event.at, "-F");
        await this.caughtUp(event.at);
        return { ...answer(null), back: true };
    }
  }

  async close() {
    for (const agent of this.agents.values()) agent.destroy();
    await Promise.all(
      serverNames.map((_, at) =>
        docker("rm", "--force", "--volumes", `${this.prefix}-${at}`).catch(() => ""),
      ),
    );
    await docker("network", "rm", this.prefix).catch(() => "");
  }
}

/** Says what differs from the scenario, and keeps the answers when nothing does. */
export async function compare(scenario: Scenario, keep: boolean): Promise<string[]> {
  const servers = new Servers();
  const problems: string[] = [];
  const answers: Compared["answers"] = [];
  try {
    await servers.open(scenario.quorum ?? "majority");
    for (const [at, { title, cluster: event, expect }] of scenario.steps.entries()) {
      if (!event) throw new Error(`${title} is no event of a cluster`);
      const wanted = expect.answer;
      const last = scenario.steps[at - 1]?.cluster;
      if (wanted?.sometimes && event.do === "read" && last?.do === "write") {
        const missed = await servers.misses(last.at, event.at);
        if (missed === 0) problems.push(`${title}: none of ${pairs} reads missed the write before it`);
        answers.push({ status: 200, seconds: 0, missed });
        continue;
      }
      const real = await servers.play(event);
      answers.push(real);
      if (!wanted || !real) continue;
      if ((real.status ?? "none") !== wanted.status)
        problems.push(`${title}: ${real.status} in place of ${wanted.status}`);
      if (wanted.orders && JSON.stringify(real.orders) !== JSON.stringify(wanted.orders))
        problems.push(`${title}: orders ${real.orders?.join(", ")} in place of ${wanted.orders.join(", ")}`);
    }
    if (keep && problems.length === 0) {
      const compared: Compared = {
        ...{ scenario: scenario.id, hash: scenarioHash(scenario), version, build: servers.build },
        image: image.official ? image.name : "The official release archive, in containers made for the test",
        comparedOn: new Date().toISOString().slice(0, 10),
        answers,
      };
      const file = comparedFile(content, scenario.id);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify(compared, null, 2)}\n`);
    }
    return problems;
  } finally {
    await servers.close();
  }
}
