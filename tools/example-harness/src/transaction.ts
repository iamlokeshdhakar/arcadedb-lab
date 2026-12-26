import type { LabServer } from "./server.ts";

/** A transaction over HTTP. Each statement in it has to work. */
export async function begin(server: LabServer, database: string, isolationLevel?: "REPEATABLE_READ") {
  const begun = await server.request("POST", `begin/${database}`, isolationLevel && { isolationLevel });
  const id = begun.headers.get("arcadedb-session-id");
  if (!id) throw new Error("No session id came back");
  const inside = { "arcadedb-session-id": id };
  const end = async (how: "commit" | "rollback") => {
    const { status, body } = await server.request("POST", `${how}/${database}`, undefined, inside);
    const kind = String(body.exception ?? "")
      .split(".")
      .at(-1);
    return { status, kind };
  };
  return {
    /** For a statement that may be refused. It returns the number of the answer. */
    async send(statement: string) {
      return (await server.command(database, "sql", statement, inside)).status;
    },
    async run(statement: string) {
      const { status, body } = await server.command(database, "sql", statement, inside);
      if (status !== 200) throw new Error(`${statement}\n${JSON.stringify(body)}`);
      return body.result as Record<string, unknown>[];
    },
    commit: () => end("commit"),
    async rollback() {
      const { status } = await end("rollback");
      if (status !== 204) throw new Error(`The rollback answered ${status}`);
    },
  };
}
