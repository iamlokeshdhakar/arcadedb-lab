/**
 * Plays every scenario, compares the answers with what the scenario promises and keeps them for readers without a
 * runner:
 *
 *   pnpm labs:record            plays and writes content/labs/recordings
 *   pnpm labs:record --check    plays and writes nothing
 *
 * Names of labs or scenarios after that limit it to those. The Cluster Simulator has its turn only when it is named,
 * see cluster.ts.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Recording } from "@lab/lab-schema";
import { isSimulated, loadScenarios, recordingFile, scenarioHash } from "@lab/lab-schema/node";
import { compare } from "./cluster.ts";
import { DockerDriver } from "./docker.ts";
import { content, image, version } from "./content.ts";
import { playAll } from "./play.ts";
import { firstDatabase, Session } from "./session.ts";

const check = process.argv.includes("--check");
const named = process.argv.slice(2).filter((argument) => !argument.startsWith("--"));
const chosen = loadScenarios(content).filter(
  ({ id, lab }) => named.length === 0 || named.includes(id) || named.includes(lab),
);
if (chosen.length === 0) throw new Error("There is no such lab or scenario");
const driver = new DockerDriver(`record-${process.pid}`);
const missing = await driver.problem(image.name);
if (missing) {
  console.error(missing);
  process.exit(1);
}

const tell = (id: string, problems: string[]) => {
  console.log(`${problems.length > 0 ? "FAIL" : "ok  "} ${id}`);
  for (const problem of problems) console.log(`       ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
};

if (named.length > 0)
  for (const scenario of chosen.filter(isSimulated)) tell(scenario.id, await compare(scenario, !check));

const scenarios = chosen.filter((scenario) => !isSimulated(scenario));
const [first] = scenarios;
if (!first) process.exit();

const session = new Session(driver, "record", first);
try {
  await session.open();
  for (const scenario of scenarios) {
    await session.reset(scenario);
    const { outcomes, problems } = await playAll(session, scenario);
    tell(scenario.id, problems);
    if (check || problems.length > 0) continue;
    const recording: Recording = {
      scenario: scenario.id,
      hash: scenarioHash(scenario),
      version,
      build: session.view().build,
      image: image.official ? image.name : "The official release archive, in a container made for the test",
      recordedOn: new Date().toISOString().slice(0, 10),
      steps: outcomes.map(({ ok, rows, cut, plan, failure, after, measured, sight }) => ({
        ...{ ok, rows, cut, plan, failure },
        ...(after && { after }),
        ...(measured && { measured }),
        ...(sight && { sight }),
      })),
      graph: scenario.lab === "graph-visualizer" ? await session.graph(firstDatabase) : null,
    };
    const file = recordingFile(content, scenario.id);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(recording, null, 2)}\n`);
  }
} finally {
  await session.close();
}
