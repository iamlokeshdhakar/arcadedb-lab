import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { limits, terminal } from "../src/processes.ts";
import type { Script } from "../src/script.ts";

const program = `import com.arcadedb.database.*;

public class Open {
  public static void main(String[] args) {
    try (DatabaseFactory factory = new DatabaseFactory(args[0]); Database db = factory.open()) {
      db.query("sql", "SELECT name FROM Book").stream().forEach(row -> System.out.println(row.toJSON()));
    } catch (Exception e) {
      System.out.println(e.getCause() == null ? e.getMessage() : e.getCause().getMessage());
    }
  }
}
`;

const script: Script = async ({ server, folder }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Library");
  await server.rows("Library", "CREATE DOCUMENT TYPE Book");
  await server.rows("Library", "INSERT INTO Book SET name = 'Dune'");
  const own = join(folder, "program");
  mkdirSync(own);
  writeFileSync(join(own, "Open.java"), program);
  const run = () => {
    const place = join(server.home, "databases/Library");
    const options = ["--add-modules", "jdk.incubator.vector", "-cp", join(server.home, "lib/*")];
    const { status, stdout, stderr } = spawnSync("java", [...options, "Open.java", place], {
      cwd: own,
      env: terminal(),
      encoding: "utf8",
      timeout: limits.stepSeconds * 1000,
    });
    if (status !== 0) throw new Error(stderr.slice(-1500));
    return stdout.trim().replace(place, "databases/Library");
  };
  const lines = [`While the server runs: ${run()}`];
  await server.stop();
  lines.push(`After it has stopped: ${run()}`);
  return lines.join("\n");
};

export default script;
