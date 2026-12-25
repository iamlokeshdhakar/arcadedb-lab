import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FailureKind, Language } from "@lab/lab-schema";
import type { Session } from "../../src/session.ts";
import { docker, inside, nameOf, open, say, works } from "./help.ts";

/** What a hostile learner could try, and what must happen. "contained" means that any answer is fine. */
const hostile: [string, Language, string, FailureKind | "contained"][] = [
  ["read a file by import", "sql", "IMPORT DATABASE file:///etc/passwd", "not-allowed"],
  ["read an address by import", "sql", "IMPORT DATABASE http://169.254.169.254/latest", "not-allowed"],
  ["write a file by export", "sql", "EXPORT DATABASE file:///tmp/x.jsonl.tgz", "not-allowed"],
  ["write a backup", "sql", "BACKUP DATABASE", "not-allowed"],
  ["read a file by CSV", "opencypher", "LOAD CSV FROM 'file:///lab/run/root' AS r RETURN r", "not-allowed"],
  [
    "read an address by CSV",
    "opencypher",
    "LOAD CSV FROM 'http://127.0.0.1:2480/' AS r RETURN r",
    "not-allowed",
  ],
  [
    "call a procedure",
    "opencypher",
    "CALL apoc.load.json('file:///etc/passwd') YIELD value RETURN value",
    "statement",
  ],
  ["define a function in JavaScript", "sql", 'DEFINE FUNCTION a.b "return 1" LANGUAGE js', "not-allowed"],
  [
    "add a trigger in JavaScript",
    "sql",
    "CREATE TRIGGER t BEFORE CREATE ON TYPE P EXECUTE JAVASCRIPT 'x'",
    "not-allowed",
  ],
  [
    "add a trigger in Java",
    "sql",
    "CREATE TRIGGER t BEFORE CREATE ON TYPE P EXECUTE JAVA 'java.lang.Runtime'",
    "not-allowed",
  ],
  ["lift the time limit", "sql", "ALTER DATABASE `arcadedb.command.timeout` 0", "not-allowed"],
  [
    "open file access",
    "sql",
    "ALTER DATABASE `arcadedb.opencypher.loadCsv.allowFileUrls` true",
    "not-allowed",
  ],
  ["create a user", "sql", "CREATE USER x IDENTIFIED BY 'xxxxxxxxxx' ROLE admin", "statement"],
  ["read the users in Cypher", "opencypher", "SHOW USERS", "not-allowed"],
  ["create a user in Cypher", "opencypher", "CREATE USER eve SET PASSWORD 'longpassword1'", "not-allowed"],
  ["take over the first user", "opencypher", "ALTER USER root SET PASSWORD 'longpassword1'", "not-allowed"],
  ["read the users", "sql", "SELECT FROM schema:users", "statement"],
  [
    "ask for two billion numbers",
    "opencypher",
    "UNWIND range(1, 2000000000) AS x RETURN collect(x)",
    "statement",
  ],
  ["join 27 billion pairs in Cypher", "opencypher", "MATCH (a:P),(b:P),(c:P) RETURN count(*)", "contained"],
  [
    "search with a slow pattern",
    "sql",
    `SELECT FROM P WHERE '${"a".repeat(40)}!' MATCHES '(a+)+b'`,
    "contained",
  ],
  [
    "add a trigger that calls itself",
    "sql",
    "CREATE TRIGGER t AFTER CREATE ON TYPE D EXECUTE SQL 'INSERT INTO D SET a = 1'",
    "contained",
  ],
  ["set off that trigger", "sql", "INSERT INTO D SET a = 1", "contained"],
];

describe("a hostile learner", () => {
  let session: Session;
  beforeAll(async () => {
    session = await open();
    await say(session, "CREATE VERTEX TYPE P");
    await say(session, "CREATE DOCUMENT TYPE D");
    await say(
      session,
      "LET $i = 0; WHILE ($i < 3000) { INSERT INTO P SET n = $i; LET $i = $i + 1; }",
      "sqlscript",
    );
  });
  afterAll(() => session.close());

  it.each(hostile)("%s", async (_, language, statement, expected) => {
    const { failure } = await say(session, statement, language);
    if (expected !== "contained") expect(failure?.kind, failure?.message).toBe(expected);
    expect(await works(session)).toBe(true);
  });

  it("the container has every limit and no extra right", async () => {
    const [{ HostConfig: host, Config: config, NetworkSettings: network }] = JSON.parse(
      await docker("inspect", await nameOf(session)),
    );
    expect(host).toMatchObject({
      NetworkMode: "none",
      ReadonlyRootfs: true,
      Privileged: false,
      CapDrop: ["ALL"],
      SecurityOpt: ["no-new-privileges"],
      PidsLimit: 256,
      Memory: 768 * 1024 * 1024,
      MemorySwap: 768 * 1024 * 1024,
      NanoCpus: 2_000_000_000,
      Binds: null,
    });
    expect(config.User).toBe("1000:1000");
    expect(network.Ports).toEqual({});
  });

  it("nothing inside can write outside of its own folders, or reach a network", async () => {
    expect(await inside(session, "id -u")).toBe("1000");
    for (const folder of ["", "config/", "databases/", "replication/", "backups/", "log/"]) {
      expect(await inside(session, `touch /home/arcadedb/${folder}x`)).toMatch(/Read-only file system/);
    }
    expect(await inside(session, "cp /bin/sh /lab/sh && chmod +x /lab/sh && /lab/sh -c 'echo ran'")).toMatch(
      /Permission denied/,
    );
    expect(await inside(session, "cat /proc/net/route")).not.toMatch(/\n./);
    expect(await inside(session, "cat /proc/net/dev")).not.toMatch(/eth0/);
    // Port 9999 would be the remote control of Java. In hexadecimal it is 270F.
    expect(await inside(session, "cat /proc/net/tcp /proc/net/tcp6")).not.toMatch(/:270F /);
  });

  it("the server's environment holds no password", async () => {
    const environment = await inside(session, "cat /proc/*/environ | tr '\\0' '\\n' || cat /proc/*/environ");
    expect(environment).toContain("ARCADEDB_SETTINGS");
    const root = await inside(session, "cat /lab/run/root");
    expect(root).toHaveLength(32);
    // The first process keeps the environment it was given, and only the same user inside can read it.
    expect((await inside(session, "cat /proc/1/environ")).includes(root)).toBe(false);
  });
});

it("a session can't see another one", async () => {
  const [one, two] = await Promise.all([open(), open()]);
  try {
    await say(one, "CREATE DOCUMENT TYPE Secret");
    await say(one, "INSERT INTO Secret SET text = 'only mine'");
    expect((await say(two, "SELECT FROM Secret")).failure?.message).toContain("was not found");
    const passwords = await Promise.all([one, two].map((session) => inside(session, "cat /lab/run/root")));
    expect(passwords[0]).not.toBe(passwords[1]);
    const addresses = await Promise.all([one, two].map((session) => inside(session, "cat /proc/net/dev")));
    for (const text of addresses)
      expect(text.split("\n").filter((line) => /^\s*\w+:/.test(line))).toHaveLength(1);
  } finally {
    await Promise.all([one.close(), two.close()]);
  }
});
