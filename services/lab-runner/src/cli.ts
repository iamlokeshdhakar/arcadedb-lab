/**
 * Starts the lab runner on this computer:  pnpm labs
 * Ends with Ctrl+C, and takes every session with it.
 */
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { isSimulated, loadScenarios } from "@lab/lab-schema/node";
import { alreadyRunning, announce, withdraw } from "./address.ts";
import { DockerDriver } from "./docker.ts";
import { content, image } from "./content.ts";
import { Registry } from "./registry.ts";
import { createRunner } from "./server.ts";

const driver = new DockerDriver();
const problem = await driver.problem(image.name);
if (problem) {
  console.error(`The labs can't start. ${problem}`);
  process.exit(1);
}
loadScenarios(content);
if (await alreadyRunning()) {
  console.error("The labs are running already.");
  process.exit(1);
}

const registry = new Registry(driver);
const left = await registry.clean();
if (left > 0) console.log(`Removed ${left} database(s) that an earlier runner left behind.`);

const token = randomBytes(32).toString("base64url");
const runner = createRunner({
  registry,
  driver,
  token,
  scenarios: () => loadScenarios(content).filter((scenario) => !isSimulated(scenario)),
  log: (line) => console.log(line),
});
// Port 0 takes any free one. Nothing outside this computer can connect.
runner.listen(Number(process.env.LAB_RUNNER_PORT ?? 0), "127.0.0.1", () => {
  const { port } = runner.address() as AddressInfo;
  announce(`http://127.0.0.1:${port}`, token);
  console.log("The labs are ready. Start the app with `pnpm start` and open a lab.");
});

const cleaner = setInterval(() => {
  registry.clean().catch((error: Error) => console.error(`Cleaning failed: ${error.message}`));
}, 15_000);

let ending = false;
// SIGHUP is a closed terminal window, SIGBREAK is Ctrl+Break on Windows.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"] as const) {
  process.on(signal, () => {
    // A second signal, or a Docker that doesn't answer, ends the runner without waiting.
    if (ending) process.exit(1);
    ending = true;
    setTimeout(() => process.exit(1), 30_000).unref();
    clearInterval(cleaner);
    withdraw();
    runner.close();
    registry
      .endAll()
      .catch(() => undefined)
      .finally(() => process.exit(0));
  });
}
