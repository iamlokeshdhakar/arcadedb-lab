import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { limits, terminal } from "./processes.ts";

const indent = (text: string) => text.trim().replace(/^/gm, "      ");

/** Runs Java code against a database inside the program. The code finds it open, under the name `db`. */
export function runJava(home: string, folder: string, setup: string[], code: string): string {
  const own = mkdtempSync(join(folder, "java-"));
  const prepare = setup.map((statement) => `db.command("sql", ${JSON.stringify(statement)});`).join("\n");
  writeFileSync(
    join(own, "Example.java"),
    `import com.arcadedb.database.*;
import com.arcadedb.exception.*;
import com.arcadedb.query.sql.executor.*;
import java.util.concurrent.atomic.*;

public class Example {
  public static void main(String[] args) throws Exception {
    try (DatabaseFactory factory = new DatabaseFactory("${join(own, "database")}"); Database db = factory.create()) {
${indent(prepare)}
${indent(code)}
    }
  }
}
`,
  );
  const java = ["--add-modules", "jdk.incubator.vector", "-cp", join(home, "lib/*"), "Example.java"];
  const { status, stdout, stderr } = spawnSync("java", java, {
    cwd: own,
    env: terminal(),
    encoding: "utf8",
    timeout: limits.stepSeconds * 1000,
  });
  if (status !== 0) throw new Error(`The program failed:\n${stderr.slice(-1500)}`);
  // The log of the engine goes to stderr.
  return stdout;
}
