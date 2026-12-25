import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import type { Compared, Recording } from "./api.ts";
import { scenarioSchema, type Scenario } from "./scenario.ts";

/** Where the runner tells the web app how to reach it. Only the user who started it can read the file. */
export const addressFile = process.env.LAB_RUNNER_FILE ?? join(homedir(), ".cache/arcadedb-lab/runner.json");

const releaseSchema = z.object({ id: z.string(), image: z.string() });

/** The ArcadeDB that the platform teaches, and so the one that the labs run. `content/version.yaml` names it. */
export const releaseOf = (contentRoot: string) =>
  releaseSchema.parse(parse(readFileSync(join(contentRoot, "version.yaml"), "utf8")));

/** Reads and checks every scenario of `content/labs/scenarios`. */
export function loadScenarios(contentRoot: string): Scenario[] {
  const folder = join(contentRoot, "labs/scenarios");
  if (!existsSync(folder)) return [];
  const problems: string[] = [];
  const scenarios = readdirSync(folder)
    .filter((file) => file.endsWith(".yaml"))
    .flatMap((file) => {
      const result = scenarioSchema.safeParse(parse(readFileSync(join(folder, file), "utf8")));
      if (!result.success) {
        problems.push(
          ...result.error.issues.map((issue) => `${file}: ${issue.path.join(".")}: ${issue.message}`),
        );
        return [];
      }
      if (result.data.id !== basename(file, ".yaml")) problems.push(`${file}: the id must match the name`);
      return [result.data];
    });
  if (problems.length > 0) throw new Error(`Lab scenarios:\n  - ${problems.join("\n  - ")}`);
  return scenarios.sort((a, b) => a.lab.localeCompare(b.lab) || a.order - b.order);
}

/** Changes with everything that has an effect on the answers, and not with the words around it. */
export function scenarioHash(scenario: Scenario): string {
  const steps = scenario.steps.map(
    ({ language, statement, walk, parameters, mode, action, client, look, cluster }) => ({
      ...{ language, statement, walk, parameters, mode, action, client, look, cluster },
    }),
  );
  const { seed, board, quorum } = scenario;
  return createHash("sha256").update(JSON.stringify({ seed, steps, board, quorum })).digest("hex");
}

/** The scenarios that no database plays, because the whole lab is a simulation. */
export const isSimulated = ({ steps }: Scenario) => steps.some(({ cluster }) => cluster);

export const recordingFile = (contentRoot: string, scenario: string) =>
  join(contentRoot, "labs/recordings", `${scenario}.json`);

/** Every recording that still belongs to its scenario, and to the ArcadeDB of the labs. */
export function loadRecordings(contentRoot: string, scenarios: Scenario[]): Recording[] {
  const { id: version } = releaseOf(contentRoot);
  return scenarios.flatMap((scenario) => {
    const file = recordingFile(contentRoot, scenario.id);
    if (!existsSync(file)) return [];
    const recording = JSON.parse(readFileSync(file, "utf8")) as Recording;
    const fits = recording.hash === scenarioHash(scenario) && recording.version === version;
    return fits ? [recording] : [];
  });
}

export const comparedFile = (contentRoot: string, scenario: string) =>
  join(contentRoot, "labs/compared", `${scenario}.json`);

/** What real servers answered to the scenarios of the simulator, as far as it still belongs to them. */
export function loadCompared(contentRoot: string, scenarios: Scenario[]): Compared[] {
  const { id: version } = releaseOf(contentRoot);
  return scenarios.filter(isSimulated).flatMap((scenario) => {
    const file = comparedFile(contentRoot, scenario.id);
    if (!existsSync(file)) return [];
    const compared = JSON.parse(readFileSync(file, "utf8")) as Compared;
    return compared.hash === scenarioHash(scenario) && compared.version === version ? [compared] : [];
  });
}
