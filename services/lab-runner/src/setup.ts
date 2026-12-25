/** Downloads the official image once:  pnpm labs:setup */
import { spawnSync } from "node:child_process";
import { image } from "./content.ts";

console.log(`Downloading ${image.name}`);
const { status, error } = spawnSync("docker", ["pull", image.name], { stdio: "inherit" });
if (error || status !== 0) {
  console.error("Docker could not download it. Is Docker installed and running?");
  process.exit(1);
}
console.log("Done. Start the labs with `pnpm labs`.");
