import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { addressFile } from "@lab/lab-schema/node";

export function announce(url: string, token: string) {
  mkdirSync(dirname(addressFile), { recursive: true });
  rmSync(addressFile, { force: true });
  writeFileSync(addressFile, JSON.stringify({ url, token }), { mode: 0o600 });
}

export function withdraw() {
  rmSync(addressFile, { force: true });
}

/** True when the runner of an earlier start still answers. */
export async function alreadyRunning(): Promise<boolean> {
  try {
    const { url, token } = JSON.parse(readFileSync(addressFile, "utf8")) as { url: string; token: string };
    // Not its health: that asks Docker, and a slow Docker would make a living runner look gone.
    const headers = { authorization: `Bearer ${token}`, "x-lab-learner": "-".repeat(32) };
    return (await fetch(`${url}/sessions`, { headers, signal: AbortSignal.timeout(5000) })).ok;
  } catch {
    return false;
  }
}
