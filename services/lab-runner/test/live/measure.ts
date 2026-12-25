/** Measures what docs/phase-3/measurements.md reports:  node services/lab-runner/test/live/measure.ts */
import { cpus, totalmem } from "node:os";
import { version } from "../../src/content.ts";
import { docker, empty, inside, nameOf, open, say, scenarios } from "./help.ts";

const middle = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const range = (values: number[]) =>
  `${Math.round(middle(values))} (${Math.round(Math.min(...values))} to ${Math.round(Math.max(...values))})`;
const memory = async (name: string) =>
  (await docker("stats", "--no-stream", "--format", "{{.MemUsage}}", name)).split(" / ")[0];

console.log(`${cpus().length} CPUs, ${Math.round(totalmem() / 2 ** 30)} GB`);
const starts: number[] = [];
for (let round = 0; round < 5; round++) {
  const from = performance.now();
  const session = await open();
  starts.push(performance.now() - from);
  await session.close();
}
const session = await open();
const other = await open();
const idle = await memory(await nameOf(session));
const resets: number[] = [];
for (const scenario of scenarios) {
  const from = performance.now();
  await session.reset(scenario);
  resets.push(performance.now() - from);
}
const quick = async (count: number) => {
  const times: number[] = [];
  for (let round = 0; round < count; round++) times.push((await say(other, "SELECT 1 AS one")).milliseconds);
  return times;
};
await other.reset(empty);
await quick(40);
const alone = await quick(60);
const loud = say(session, "LET $i = 0; WHILE (true) { LET $i = $i + 1; }", "sqlscript");
const beside = await quick(60);
await loud;
console.log(`${version}
  start to first statement, ms, 5 runs: ${range(starts)}
  load a scenario, ms, ${resets.length} scenarios: ${range(resets)}
  memory after the start: ${idle}, after every scenario: ${await memory(await nameOf(session))}
  processes: ${await inside(session, "cat /sys/fs/cgroup/pids/pids.current")}
  smallest statement, ms, 60 runs: ${range(alone)}, beside a session under full load: ${range(beside)}`);
await Promise.all([session.close(), other.close()]);
