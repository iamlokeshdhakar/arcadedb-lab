import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import {
  sqlName,
  type ActRequest,
  type After,
  type Client,
  type ExecuteRequest,
  type Files,
  type Graph,
  type IndexEntry,
  type IndexView,
  type Isolation,
  type Outcome,
  type PageView,
  type Row,
  type Scenario,
  type SessionView,
  type Structure,
  type Work,
} from "@lab/lab-schema";
import { ArcadeDb, TooLarge, TooLong, type Answer, type Login } from "./arcadedb.ts";
import type { Driver, Instance } from "./driver.ts";
import { DatabaseFiles } from "./files.ts";
import { image, version } from "./content.ts";
import { limits } from "./limits.ts";
import { measure } from "./measure.ts";
import { Problem } from "./problem.ts";
import { groups, protection, settings, unlisted } from "./profiles.ts";
import { graphOf, outcomeOf, structureOf } from "./shape.ts";

const took = (milliseconds: number): Outcome => ({
  ...{ ok: true, milliseconds, rows: [], cut: false, plan: null },
  failure: null,
});

const secret = () => randomBytes(24).toString("base64url");
export const firstDatabase = "lab";

/** Two measurements at once would measure each other, also those of two learners. */
let measuring = false;

/** What one learner's ArcadeDB holds and may do. It lives in one container of its own. */
export class Session {
  readonly id = randomBytes(16).toString("hex");
  readonly owner: string;
  private readonly driver: Driver;
  private readonly startedAt = Date.now();
  private usedAt = Date.now();
  private instance: Instance | undefined;
  private server: ArcadeDb | undefined;
  private readonly root: Login = { name: "root", password: secret() };
  private readonly learner: Login = { name: "learner", password: secret() };
  private scenario: Scenario;
  private round = secret();
  private build = "";
  private databases: string[] = [];
  /** Ends with the work that runs now. */
  private working: Promise<unknown> | null = null;
  private waiting = 0;
  private closed = false;
  /** The transactions that are open, one for a client at the most. */
  private readonly transactions = new Map<
    Client,
    { id: string; isolation: Isolation; database: string; over: boolean }
  >();
  /** The lab ended the database process and has not started it again. */
  stopped = false;
  /** ArcadeDB started again after the learner had ended it. */
  recovered = false;
  /** Ends when the first start has ended, well or not. */
  opened: Promise<unknown> = Promise.resolve();

  constructor(driver: Driver, owner: string, scenario: Scenario) {
    this.driver = driver;
    this.owner = owner;
    this.scenario = scenario;
  }

  get endsAt() {
    return this.startedAt + limits.maximumAgeMs;
  }

  get idleUntil() {
    return Math.min(this.usedAt + limits.idleMs, this.endsAt);
  }

  get over() {
    return this.closed || (!this.working && Date.now() >= this.idleUntil) || Date.now() >= this.endsAt;
  }

  view(): SessionView {
    return {
      id: this.id,
      build: this.build,
      officialImage: image.official,
      scenario: this.scenario.id,
      round: this.round,
      databases: this.databases,
      stopped: this.stopped,
      idleUntil: new Date(this.idleUntil).toISOString(),
      endsAt: new Date(this.endsAt).toISOString(),
    };
  }

  /**
   * One thing at a time. A request waits a moment for the one before it, because the page reads what is
   * stored while the learner goes on. It does not wait longer, so a slow statement can't pile up others.
   */
  private async alone<T>(work: () => Promise<T>): Promise<T> {
    const until = Date.now() + limits.waitMs;
    while (this.working && this.waiting < limits.waiting && Date.now() < until) {
      this.waiting++;
      await Promise.race([this.working, sleep(until - Date.now())]);
      this.waiting--;
    }
    if (this.over) throw new Problem("session-over", "This session has ended.");
    if (this.working) throw new Problem("busy", "A statement is still running. Wait for its answer.");
    const { promise, resolve } = Promise.withResolvers<null>();
    this.working = promise;
    this.usedAt = Date.now();
    try {
      return await work();
    } finally {
      this.working = null;
      this.usedAt = Date.now();
      resolve(null);
    }
  }

  private check(round: string) {
    if (round !== this.round) {
      throw new Problem("other-tab", "This session was started again, maybe in another tab.");
    }
  }

  open(): Promise<void> {
    const opening = this.alone(() => this.start());
    this.opened = opening.catch(() => undefined);
    return opening;
  }

  private async start() {
    if (this.closed) throw new Problem("session-over", "This session has ended.");
    this.stopped = false;
    this.recovered = false;
    const instance = await this.driver.start({
      session: this.id,
      image: image.name,
      settings,
      rootPassword: this.root.password,
      groups: JSON.stringify(groups),
    });
    this.instance = instance;
    this.server = new ArcadeDb(instance.agent);
    // It may have been closed while the container was starting.
    if (this.closed) {
      await instance.remove();
      throw new Problem("session-over", "This session has ended.");
    }
    await this.ready();
    await this.command(
      `create user ${JSON.stringify({
        name: this.learner.name,
        password: this.learner.password,
        databases: { "*": ["learner"] },
      })}`,
    );
    await this.create(firstDatabase);
    await this.verify();
    await this.load();
  }

  private async ready() {
    const end = Date.now() + limits.startMs;
    while (Date.now() < end) {
      const answer = await this.server?.send(null, "GET", "ready", undefined, 2000).catch(() => null);
      if (answer?.status === 204) return;
      if (this.closed || !(await this.instance?.running())) break;
      await sleep(100);
    }
    throw new Error("ArcadeDB did not start");
  }

  /** Refuses to serve a session whose protection is not in force. */
  private async verify() {
    const answer = await this.server?.send(this.root, "GET", "server?mode=basic");
    const languages = answer?.body.languages as string[] | undefined;
    if (!languages || languages.includes("js")) throw new Error("The scripting engine is not off");
    this.build = String(answer?.body.version ?? "");
    if (!this.build.startsWith(`${version} `)) throw new Error(`The image holds ${this.build}`);
    const { rows } = await this.statement("sql", "SELECT settings FROM schema:database");
    const found = (rows[0]?.settings ?? []) as { key: string; value: unknown }[];
    const inForce = new Map(found.map(({ key, value }) => [key, String(value)]));
    for (const [name, value] of Object.entries(protection)) {
      if (!unlisted.has(name) && inForce.get(name) !== value) throw new Error(`${name} is not in force`);
    }
    const refused = await this.statement("sql", "ALTER DATABASE `arcadedb.command.timeout` 0");
    if (refused.failure?.kind !== "not-allowed") throw new Error("The learner could change a setting");
  }

  private async command(command: string) {
    const answer = await this.server?.send(this.root, "POST", "server", { command });
    if (answer?.status !== 200) throw new Error(`A server command failed: ${JSON.stringify(answer?.body)}`);
  }

  private async create(name: string) {
    await this.command(`create database ${name}`);
    this.databases = [...this.databases, name];
  }

  private async statement(
    language: string,
    command: string,
    options: { database?: string; parameters?: Row; rows?: number; transaction?: string | undefined } = {},
  ): Promise<Outcome> {
    const { database = firstDatabase, parameters, rows = limits.rows, transaction } = options;
    const body = {
      language,
      command,
      limit: rows,
      ...(parameters && Object.keys(parameters).length > 0 && { params: parameters }),
    };
    return (await this.ask(`command/${database}`, body, transaction)).outcome;
  }

  /** One request of the learner, with the time it took. */
  private async ask(
    path: string,
    body?: unknown,
    transaction?: string,
  ): Promise<{ answer: Answer; outcome: Outcome }> {
    if (!this.server) throw new Problem("session-over", "This session has ended.");
    if (this.stopped) throw new Problem("bad-request", "ArcadeDB is stopped. Start it again first.");
    const from = performance.now();
    const answer = await this.server.send(this.learner, "POST", path, body, limits.hardStopMs, transaction);
    return { answer, outcome: outcomeOf(answer, Math.round((performance.now() - from) * 10) / 10) };
  }

  /** The first state of the scenario. */
  private async load() {
    for (const { language, statement } of this.scenario.seed) {
      const { failure } = await this.statement(language, statement);
      if (failure) throw new Error(`The first data of ${this.scenario.id} failed: ${failure.message}`);
    }
    this.round = secret();
  }

  /** Removes the container with everything in it, and starts a new one with the first state. */
  private async renew() {
    this.transactions.clear();
    try {
      await this.instance?.remove();
      this.databases = [];
      await this.start();
    } catch (error) {
      // A database that did not start as it should must not answer.
      this.closed = true;
      await this.instance?.remove();
      throw error;
    }
  }

  reset(scenario: Scenario): Promise<SessionView> {
    return this.alone(async () => {
      this.scenario = scenario;
      this.recovered = false;
      try {
        if (this.stopped) throw new Error("It needs a new start");
        await this.forget();
        for (const name of this.databases) await this.command(`drop database ${name}`);
        this.databases = [];
        await this.create(firstDatabase);
        await this.load();
      } catch {
        await this.renew();
      }
      return this.view();
    });
  }

  /** Rolls back what is open, so that nothing holds the database. */
  private async forget() {
    for (const { id, database } of this.transactions.values())
      await this.ask(`rollback/${database}`, undefined, id);
    this.transactions.clear();
  }

  execute(request: ExecuteRequest): Promise<Outcome> {
    const { language, mode, statement, parameters, database, client } = request;
    const command = mode === "run" ? statement : `${mode.toUpperCase()} ${statement}`;
    return this.guarded(request, async () => {
      const own = client && this.transactions.get(client);
      const outcome = await this.statement(language, command, { database, parameters, transaction: own?.id });
      // Over HTTP an error ends the whole transaction.
      if (own && !outcome.ok) own.over = true;
      return outcome;
    });
  }

  /** Everything that a learner does beside statements. */
  act(request: ActRequest): Promise<Outcome> {
    return this.guarded(request, () => this.perform(request));
  }

  private async perform({ action, client, database }: ActRequest): Promise<Outcome> {
    switch (action.do) {
      case "begin": {
        if (!client) throw new Problem("bad-request", "Name a client.");
        const before = this.transactions.get(client);
        if (before?.over) await this.ask(`rollback/${before.database}`, undefined, before.id);
        else if (before) {
          throw new Problem(
            "bad-request",
            `Client ${client} has an open transaction. Commit it or roll it back.`,
          );
        }
        const { isolation } = action;
        const { answer, outcome } = await this.ask(`begin/${database}`, { isolationLevel: isolation });
        if (answer.transaction)
          this.transactions.set(client, { id: answer.transaction, isolation, database, over: false });
        return outcome;
      }
      case "commit":
      case "rollback": {
        const own = client && this.transactions.get(client);
        if (!own) throw new Problem("bad-request", `Client ${client ?? ""} has no open transaction.`);
        this.transactions.delete(client);
        return (await this.ask(`${action.do}/${own.database}`, undefined, own.id)).outcome;
      }
      case "measure":
        return this.measure(action.work, action.at, database);
      default:
        return this.crash(action.do);
    }
  }

  private async measure(work: Work, at: number[], database: string): Promise<Outcome> {
    const instance = this.instance;
    if (!instance) throw new Problem("session-over", "This session has ended.");
    if (this.stopped) throw new Problem("bad-request", "ArcadeDB is stopped. Start it again first.");
    if (measuring) {
      throw new Problem("busy", "Another measurement is running on this computer. Wait until it has ended.");
    }
    measuring = true;
    const from = Date.now();
    const agent = instance.connections(limits.measure.connections);
    const server = new ArcadeDb(agent);
    const ask = async (command: string, params?: Row, language = "sql") => {
      if (Date.now() - from > limits.measure.allMs) {
        throw new Problem(
          "failed",
          "The measurement took too long, so the lab ended it. Try a smaller value.",
        );
      }
      const body = { language, command, limit: limits.serverRows, ...(params && { params }) };
      const answer = await server.send(this.learner, "POST", `command/${database}`, body);
      const { failure, rows } = outcomeOf(answer, 0);
      if (failure) throw new Problem("failed", `ArcadeDB ended the measurement: ${failure.message}`);
      return rows;
    };
    const worked = async () => {
      const stat = String(await instance.run(["/bin/sh", "-c", "cat /proc/$(cat /lab/run/pid)/stat"]));
      // The name in brackets can hold spaces. The 12th and 13th value after it are the time, in hundredths.
      const values = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
      return (Number(values[11]) + Number(values[12])) / 100;
    };
    try {
      const measured = await measure({ ask, worked }, work, at);
      return { ...took(Date.now() - from), measured };
    } finally {
      agent.destroy();
      measuring = false;
    }
  }

  /** Ends the process as a crash would, without a word to it. The files stay, because the container goes on. */
  private async crash(what: "kill" | "start") {
    const from = Date.now();
    const instance = this.instance;
    if (!instance) throw new Problem("session-over", "This session has ended.");
    const shell = (command: string) => instance.run(["/bin/sh", "-c", command]);
    if (what === "start") {
      if (!this.stopped) throw new Problem("bad-request", "ArcadeDB is running.");
      await shell("rm -f /lab/run/stopped");
      await this.ready();
      this.stopped = false;
      this.recovered = true;
      return took(Date.now() - from);
    }
    if (this.stopped) throw new Problem("bad-request", "ArcadeDB is stopped already.");
    await shell("touch /lab/run/stopped && kill -9 $(cat /lab/run/pid)");
    this.stopped = true;
    // A client loses its transaction with the server.
    this.transactions.clear();
    // Its connections ended with it.
    instance.agent.destroy();
    return took(Date.now() - from);
  }

  /** The records of the board. */
  async stored(): Promise<Row[]> {
    const { board } = this.scenario;
    if (!board) return [];
    return (await this.statement("sql", `SELECT FROM ${sqlName(board.type)} ORDER BY @rid`)).rows;
  }

  /** What stands in the database after a step, for a scenario with a board. */
  private async after(): Promise<{ after?: After }> {
    const { board } = this.scenario;
    if (!board || this.stopped) return {};
    const rows = await this.stored();
    const open = [...this.transactions].map(([client, { isolation, over }]) => ({ client, isolation, over }));
    return { after: { stored: rows, open } };
  }

  private guarded(
    request: { round: string; database: string },
    work: () => Promise<Outcome>,
  ): Promise<Outcome> {
    return this.alone(async () => {
      this.check(request.round);
      this.known(request.database);
      try {
        const outcome = await work();
        return { ...outcome, ...(await this.after()), session: this.view() };
      } catch (error) {
        if (error instanceof Problem) throw error;
        const from = this.usedAt;
        const why = await this.why(error);
        // The connection broke, but the database is there with everything in it.
        if (!why) {
          throw new Problem(
            "failed",
            "The lab lost the connection to your database. Nothing was deleted. Look at what is stored before you run the statement again.",
          );
        }
        await this.renew();
        const kind = error instanceof TooLarge ? "too-large" : "restarted";
        const message = `${why} The database started again with its first data.`;
        const milliseconds = Date.now() - from;
        return {
          ...{ ok: false, milliseconds, rows: [], cut: false, plan: null },
          failure: { kind, message },
          session: this.view(),
        };
      }
    });
  }

  /** Why a statement had no answer and the database must start again, or null when it can go on. */
  private async why(error: unknown): Promise<string | null> {
    if (error instanceof TooLarge) {
      return "The answer was larger than 4 MB. Ask for fewer rows or fewer properties.";
    }
    if (error instanceof TooLong) {
      return `The statement was still running after ${limits.hardStopMs / 1000} seconds, so the lab stopped the database.`;
    }
    // A database that ended closes its connection a moment before its container is gone.
    for (let look = 0; look < 10; look++) {
      if (!(await this.instance?.running())) {
        return "The statement used more memory than this small database has, so the database ended.";
      }
      await sleep(100);
    }
    return null;
  }

  /** What the page itself reads. */
  private read<T>(work: () => Promise<T>): Promise<T> {
    return this.alone(async () => {
      try {
        return await work();
      } catch (error) {
        if (!(error instanceof TooLarge)) throw error;
        throw new Problem(
          "bad-request",
          "What is stored is too large to show here. Your statements still work.",
        );
      }
    });
  }

  private known(database: string) {
    if (!this.databases.includes(database)) {
      throw new Problem("bad-request", `There is no database named ${database}.`);
    }
  }

  createDatabase(round: string, name: string): Promise<SessionView> {
    return this.alone(async () => {
      this.check(round);
      if (this.databases.includes(name)) throw new Problem("bad-request", `${name} exists already.`);
      if (this.databases.length >= limits.databases) {
        throw new Problem("bad-request", `A session can have ${limits.databases} databases.`);
      }
      await this.create(name);
      return this.view();
    });
  }

  dropDatabase(round: string, name: string): Promise<SessionView> {
    return this.alone(async () => {
      this.check(round);
      this.known(name);
      if (this.databases.length === 1) throw new Problem("bad-request", "Keep one database to work in.");
      await this.command(`drop database ${name}`);
      this.databases = this.databases.filter((known) => known !== name);
      return this.view();
    });
  }

  structure(database: string): Promise<Structure> {
    return this.read(async () => {
      this.known(database);
      const types = await this.statement("sql", "SELECT FROM schema:types", { database });
      const buckets = await this.statement("sql", "SELECT FROM schema:buckets", { database });
      return structureOf(database, types.rows, buckets.rows);
    });
  }

  /** The graph of a database, or a sample of a large one. */
  graph(database: string): Promise<Graph> {
    return this.read(async () => {
      this.known(database);
      const { rows: types } = await this.statement("sql", "SELECT name, type, records FROM schema:types", {
        database,
      });
      const read = async (kind: string, most: number) => {
        const found: Row[] = [];
        for (const { name } of types.filter((type) => type.type === kind)) {
          const { rows } = await this.statement("sql", `SELECT FROM ${sqlName(String(name))}`, {
            database,
            rows: most - found.length,
          });
          found.push(...rows);
          if (found.length >= most) break;
        }
        return found;
      };
      const count = (kind: string) =>
        types.reduce((sum, type) => sum + (type.type === kind ? Number(type.records) : 0), 0);
      const vertices = await read("vertex", limits.drawnVertices);
      const edges = await read("edge", limits.drawnEdges);
      return graphOf(vertices, edges, { vertices: count("vertex"), edges: count("edge") });
    });
  }

  private look<T>(database: string, work: (files: DatabaseFiles) => Promise<T>): Promise<T> {
    return this.alone(async () => {
      this.known(database);
      if (!this.instance) throw new Problem("session-over", "This session has ended.");
      return work(new DatabaseFiles(this.instance, database, this));
    });
  }

  files(database: string): Promise<Files> {
    return this.look(database, (files) => files.files());
  }

  page(database: string, file: number, page: number): Promise<PageView> {
    return this.look(database, (files) => files.page(file, page));
  }

  /** A merge in the background can put another file in place of an index between two reads, so it asks again. */
  private async listIndexes(database: string, files: DatabaseFiles): Promise<IndexEntry[]> {
    for (let tries = 8; ; tries--) {
      const { rows, failure } = await this.statement("sql", "SELECT FROM schema:indexes", { database });
      if (failure) throw new Problem("bad-request", failure.message);
      // An index has a part for each bucket, with a file, and one row for all of them together, without one.
      const parts = rows.filter(({ fileId }) => fileId !== undefined);
      const found = await files.indexes(parts);
      if (found.length === parts.length || tries === 0) return found;
      await sleep(250);
    }
  }

  indexes(database: string): Promise<IndexEntry[]> {
    return this.look(database, (files) => this.listIndexes(database, files));
  }

  /** An index by its name. One with several buckets has several parts, and this is the first. */
  index(database: string, name: string, key: string | null): Promise<IndexView> {
    return this.look(database, async (files) => {
      for (let tries = 3; ; tries--) {
        const entry = (await this.listIndexes(database, files)).find((found) => found.name === name);
        if (!entry) throw new Problem("bad-request", `There is no index ${name}.`);
        try {
          return await files.index(entry, key);
        } catch (error) {
          if (tries === 0) throw error;
          await sleep(300);
        }
      }
    });
  }

  /** Removes the container, also one that is only just starting. */
  async close() {
    this.closed = true;
    await this.instance?.remove();
    await this.working;
  }
}
