import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
import type { Language, Outcome, Scenario } from "@lab/lab-schema";
import { isSimulated, loadScenarios } from "@lab/lab-schema/node";
import { DockerDriver } from "../../src/docker.ts";
import { Session } from "../../src/session.ts";

export const group = process.env.LAB_RUNNER_GROUP ?? "test";
export const run = promisify(execFile);
export const docker = async (...args: string[]) => (await run("docker", args)).stdout.trim();
export const content = resolve(import.meta.dirname, "../../../../content");
export const scenarios = loadScenarios(content).filter((scenario) => !isSimulated(scenario));

export const empty: Scenario = {
  id: "empty",
  lab: "arcadedb-playground",
  order: 1,
  group: "Test",
  title: "Empty",
  goal: "Nothing",
  seed: [],
  steps: [],
  lessons: [],
  basis: [],
};

export async function open(scenario: Scenario = empty): Promise<Session> {
  const session = new Session(new DockerDriver(), "test", scenario);
  await session.open();
  return session;
}

export function say(session: Session, statement: string, language: Language = "sql"): Promise<Outcome> {
  const { round } = session.view();
  return session.execute({ round, database: "lab", language, mode: "run", statement, parameters: {} });
}

export const nameOf = (session: Session | string) =>
  docker(
    "ps",
    "--all",
    "--quiet",
    "--filter",
    `label=arcadedb-lab.session=${typeof session === "string" ? session : session.id}`,
  );
export const inside = async (session: Session, command: string) =>
  docker("exec", await nameOf(session), "sh", "-c", `{ ${command}; } 2>&1 || true`);

export async function works(session: Session): Promise<boolean> {
  const { rows } = await say(session, "SELECT 1 AS one");
  return rows[0]?.one === 1;
}
