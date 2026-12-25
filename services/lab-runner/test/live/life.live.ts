import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SessionView } from "@lab/lab-schema";
import { DockerDriver } from "../../src/docker.ts";
import { limits } from "../../src/limits.ts";
import { Registry } from "../../src/registry.ts";
import { docker, empty, group, nameOf, run, say, scenarios } from "./help.ts";

const driver = new DockerDriver();
const containers = async () =>
  (await docker("ps", "--all", "--quiet", "--filter", `label=arcadedb-lab.group=${group}`))
    .split("\n")
    .filter(Boolean);

afterEach(async () => {
  vi.restoreAllMocks();
  await driver.sweep(() => false);
});

describe("a session", () => {
  it("ends after 15 minutes without use and leaves nothing behind", async () => {
    const registry = new Registry(driver);
    const volumes = await docker("volume", "ls", "--quiet");
    const session = await registry.start("one", empty);
    expect(await containers()).toHaveLength(1);
    const now = Date.now();
    vi.spyOn(Date, "now").mockImplementation(() => now + limits.idleMs - 5_000);
    await registry.clean();
    expect(registry.size).toBe(1);
    vi.spyOn(Date, "now").mockImplementation(() => now + limits.idleMs + 5_000);
    await registry.clean();
    expect(registry.size).toBe(0);
    expect(() => registry.find("one", session.id)).toThrow("has ended");
    expect(await containers()).toEqual([]);
    expect(await docker("volume", "ls", "--quiet")).toBe(volumes);
  });

  it("belongs to one learner, who has only one, and all together have a limit", async () => {
    const registry = new Registry(driver);
    const session = await registry.start("one", empty);
    expect(() => registry.find("two", session.id)).toThrow("has ended");
    // The same learner again gets the same database, loaded again.
    expect((await registry.start("one", empty)).id).toBe(session.id);
    for (const owner of ["two", "three", "four"]) await registry.start(owner, empty);
    await expect(registry.start("five", empty)).rejects.toMatchObject({ problem: "no-capacity" });
    await registry.endAll();
    expect(await containers()).toEqual([]);
  });

  it("stays one when two tabs start it at once, and the limits hold for many requests at once", async () => {
    const registry = new Registry(driver);
    const [one, two] = await Promise.all([registry.start("one", empty), registry.start("one", empty)]);
    expect(two.id).toBe(one.id);
    const more = ["two", "three", "four", "five", "six"];
    const results = await Promise.allSettled(more.map((owner) => registry.start(owner, empty)));
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(limits.sessionsPerHost - 1);
    expect(await containers()).toHaveLength(limits.sessionsPerHost);
    await registry.endAll();
    expect(await containers()).toEqual([]);
  });

  it("leaves nothing behind when the runner ends while one starts and another one works", async () => {
    const registry = new Registry(driver);
    const session = await registry.start("one", empty);
    const endless = "LET $i = 0; WHILE (true) { LET $i = $i + 1; }";
    const working = say(session, endless, "sqlscript").catch((error: Error) => error.message);
    const starting = registry.start("two", empty).catch((error: Error) => error.message);
    await vi.waitUntil(() => registry.size === 2);
    await sleep(100);
    await registry.endAll();
    expect(await containers()).toEqual([]);
    expect(await working).toContain("has ended");
    expect(await starting).toContain("has ended");
    await expect(registry.start("three", empty)).rejects.toThrow("is ending");
    expect(await containers()).toEqual([]);
  });

  it("keeps the learner's data when only the connection breaks", async () => {
    const registry = new Registry(driver);
    const session = await registry.start("one", empty);
    await say(session, "CREATE DOCUMENT TYPE Kept");
    const slow = say(session, "LET $i = 0; WHILE ($i < 3000000) { LET $i = $i + 1; }", "sqlscript");
    const broken = expect(slow).rejects.toThrow("Nothing was deleted");
    await sleep(300);
    // The programs that carry the runner's connections.
    await run("pkill", ["-f", `docker exec -i arcadedb-lab-${session.id.slice(0, 12)}`]);
    await broken;
    await vi.waitUntil(async () => (await say(session, "SELECT 1").catch(() => null)) !== null, {
      timeout: 20_000,
      interval: 500,
    });
    const { types } = await session.structure("lab");
    expect(types.map(({ name }) => name)).toEqual(["Kept"]);
    await registry.endAll();
  });

  it("counts statements by the minute", () => {
    const registry = new Registry(driver);
    for (let count = 0; count < limits.statementsPerMinute; count++) registry.count("one");
    expect(() => {
      registry.count("one");
    }).toThrow("Wait a moment");
    expect(() => {
      registry.count("two");
    }).not.toThrow();
  });
});

describe("the runner as a program", () => {
  const file = join(mkdtempSync(join(tmpdir(), "lab-")), "runner.json");
  const children: ChildProcess[] = [];
  afterEach(() => {
    // A runner of a failed test would go on and remove the containers of the next one.
    for (const child of children) child.kill("SIGKILL");
  });
  const start = async () => {
    const child = spawn("node", [resolve(import.meta.dirname, "../../src/cli.ts")], {
      env: { ...process.env, LAB_RUNNER_FILE: file, LAB_RUNNER_GROUP: group },
    });
    children.push(child);
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    while (!output.includes("The labs are ready")) await sleep(50);
    const { url, token } = JSON.parse(readFileSync(file, "utf8")) as { url: string; token: string };
    const ask = async (
      method: string,
      path: string,
      body?: unknown,
      headers: Record<string, string> = {},
    ) => {
      const response = await fetch(`${url}/${path}`, {
        method,
        headers: { authorization: `Bearer ${token}`, "x-lab-learner": "l".repeat(43), ...headers },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      return { status: response.status, text: await response.text() };
    };
    return { child, ask, output: () => output };
  };

  it("cleans up after a crash, keeps secrets, and refuses strangers", async () => {
    const first = await start();
    const scenario = scenarios.find(({ id }) => id === "a-record-id-returns")?.id;
    const begun = await first.ask("POST", "sessions", { scenario });
    expect(begun.status).toBe(200);
    const view = JSON.parse(begun.text) as SessionView;
    const execute = {
      round: view.round,
      database: "lab",
      language: "sql",
      statement: "SELECT 'private words' AS a",
    };
    const answers = [
      begun,
      await first.ask("POST", `sessions/${view.id}/execute`, execute),
      await first.ask("POST", `sessions/${view.id}/execute`, { ...execute, statement: "SELEC" }),
      await first.ask("GET", `sessions/${view.id}/structure/lab`),
    ];
    const password = await docker("exec", await nameOf(view.id), "sh", "-c", "cat /lab/run/root");
    for (const { text } of answers) expect(text).not.toContain(password);
    expect(first.output()).not.toContain(password);
    expect(first.output()).not.toContain("private words");

    const stranger = { "x-lab-learner": "m".repeat(43) };
    expect((await first.ask("GET", `sessions/${view.id}/structure/lab`, undefined, stranger)).status).toBe(
      404,
    );
    expect((await first.ask("GET", "sessions", undefined, { authorization: "Bearer no" })).status).toBe(400);
    expect((await first.ask("GET", "sessions", undefined, { origin: "http://evil.example" })).status).toBe(
      400,
    );
    const old = await first.ask("POST", `sessions/${view.id}/execute`, { ...execute, round: "old" });
    expect(old.status).toBe(409);
    const elsewhere = { scenario, url: "http://db.example" };
    expect((await first.ask("POST", "sessions", elsewhere)).status).toBe(400);

    first.child.kill("SIGKILL");
    await sleep(300);
    expect(await containers()).toHaveLength(1);
    const second = await start();
    expect(second.output()).toContain("Removed 1 database");
    expect(await containers()).toEqual([]);

    await second.ask("POST", "sessions", { scenario });
    expect(await containers()).toHaveLength(1);
    second.child.kill("SIGTERM");
    await new Promise((done) => second.child.on("exit", done));
    expect(await containers()).toEqual([]);
  });
});
