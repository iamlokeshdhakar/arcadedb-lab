import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, renameSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import type { Version } from "@lab/content-schema";

const cache = process.env.LAB_ARCADEDB_CACHE ?? join(homedir(), ".cache/arcadedb-lab");

async function sha256(file: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

/** The official release file, checked against the checksum in the version's record. */
export async function releaseArchive(version: Version): Promise<string> {
  mkdirSync(cache, { recursive: true });
  const file = join(cache, basename(version.archive.url));
  if (!existsSync(file)) {
    console.log(`Downloading ${version.archive.url}`);
    // curl follows the proxy settings of the machine, which fetch does not.
    const part = `${file}.part`;
    const result = spawnSync("curl", ["-fsSL", "--max-time", "600", "-o", part, version.archive.url], {
      stdio: "inherit",
    });
    if (result.status !== 0) throw new Error(`Could not download ${version.archive.url}`);
    renameSync(part, file);
  }
  const found = await sha256(file);
  if (found !== version.archive.sha256) {
    throw new Error(`${file} has checksum ${found}, but the record says ${version.archive.sha256}`);
  }
  return file;
}

/** Unpacks the release into an empty folder and returns the folder that holds bin/. */
export function unpack(archive: string, into: string): string {
  mkdirSync(into, { recursive: true });
  const result = spawnSync("tar", ["-xzf", archive, "-C", into, "--no-same-owner"], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`Could not unpack ${archive}: ${result.stderr}`);
  return join(into, basename(archive, ".tar.gz"));
}
