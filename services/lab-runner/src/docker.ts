import { execFile, spawn, type ExecFileOptions } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { addressFile } from "@lab/lab-schema/node";
import type { Driver, Instance, InstanceSpec } from "./driver.ts";
import { limits } from "./limits.ts";
import { PipeAgent } from "./pipe.ts";

const start = promisify(execFile);
/** Every call has an end, so that a Docker that hangs can't hold the runner. */
const docker = async (args: string[], options: ExecFileOptions = {}) =>
  String((await start("docker", args, { timeout: 20_000, maxBuffer: 10_000_000, ...options })).stdout);

const label = "arcadedb-lab.session";
/** Runners of different groups leave each other's containers alone. Each address file has its own runner. */
const ownGroup =
  process.env.LAB_RUNNER_GROUP ??
  `main-${createHash("sha256").update(addressFile).digest("hex").slice(0, 12)}`;

/**
 * Runs ArcadeDB until it ends. The container ends with it, unless the lab ended it on purpose and left a mark:
 * then it starts again once the mark is gone.
 */
const keeper = `while :; do
./bin/server.sh
[ -e /lab/run/stopped ] || exit 1
while [ -e /lab/run/stopped ]; do sleep 0.2 || sleep 1; done
done`;

/**
 * Runs inside the container before ArcadeDB. It moves the secrets out of the environment, and ends
 * everything at the maximum age, also when the runner is no longer there.
 */
const prelude = `umask 077
mkdir -p /lab/config /lab/databases /lab/log /lab/run
printf %s "$LAB_ROOT_PASSWORD" > /lab/run/root
printf %s "$LAB_GROUPS" > /lab/config/server-groups.json
unset LAB_ROOT_PASSWORD LAB_GROUPS
exec timeout -s KILL ${limits.maximumAgeMs / 1000} /bin/sh -c '${keeper}'`;

/** The arguments of `docker run`. Each limit and each protection is one line. */
export function runArguments(spec: InstanceSpec, name: string, group: string): string[] {
  const own = "uid=1000,gid=1000,mode=700";
  return [
    "run",
    "--detach",
    "--rm",
    ...["--pull", "never"],
    ...["--name", name],
    ...["--label", `${label}=${spec.session}`],
    ...["--label", `arcadedb-lab.group=${group}`],
    // No network at all, not even to other containers. No port is published.
    ...["--network", "none"],
    // Nothing can be written except to three small folders in memory, and nothing there can be run.
    "--read-only",
    ...["--tmpfs", `/lab:rw,noexec,nosuid,nodev,size=${limits.storageMb}m,${own}`],
    // A log of its own size, so that a statement that fills the log leaves the databases alone.
    ...["--tmpfs", `/lab/log:rw,noexec,nosuid,nodev,size=${limits.logMb}m,${own}`],
    ...["--tmpfs", `/tmp:rw,noexec,nosuid,nodev,size=${limits.temporaryMb}m,${own}`],
    // The image declares these folders as volumes. Without a cover, each would be a writable place on disk.
    ...["databases", "replication", "backups", "log"].flatMap((folder) => [
      "--tmpfs",
      `/home/arcadedb/${folder}:ro,noexec,nosuid,nodev,size=4k`,
    ]),
    ...["--mount", "type=volume,destination=/home/arcadedb/config,readonly"],
    ...["--user", "1000:1000"],
    ...["--cap-drop", "ALL"],
    ...["--security-opt", "no-new-privileges"],
    ...["--pids-limit", String(limits.processes)],
    ...["--memory", `${limits.memoryMb}m`],
    ...["--memory-swap", `${limits.memoryMb}m`],
    ...["--cpus", String(limits.cpus)],
    ...["--log-driver", "json-file", "--log-opt", "max-size=1m"],
    // The two values come from the environment of this command, so that no process list shows them.
    ...["--env", "LAB_ROOT_PASSWORD"],
    ...["--env", "LAB_GROUPS"],
    ...["--env", `ARCADEDB_SETTINGS=${spec.settings.join(" ")}`],
    ...["--env", `ARCADEDB_OPTS_MEMORY=-Xms64m -Xmx${limits.heapMb}m`],
    ...["--env", "ARCADEDB_OPTS_GC=-XX:+UseSerialGC"],
    ...["--env", "JAVA_OPTS=-XX:+ExitOnOutOfMemoryError"],
    // A blank value keeps the remote control port of Java closed.
    ...["--env", "ARCADEDB_JMX= "],
    ...["--env", "ARCADEDB_PID=/lab/run/pid"],
    ...["--env", "ARCADEDB_LOG_DIR=/lab/log"],
    ...["--entrypoint", "/bin/sh"],
    spec.image,
    ...["-c", prelude],
  ];
}

const reason = (error: unknown) =>
  String((error as { stderr?: string }).stderr || (error as Error).message)
    .split("\n")
    .find((line) => line.trim() !== "") ?? "";

/** Containers on this computer, through the `docker` command. */
export class DockerDriver implements Driver {
  private readonly group: string;

  constructor(group = ownGroup) {
    this.group = group;
  }

  async problem(image: string): Promise<string | null> {
    try {
      await docker(["version", "--format", "{{.Server.Version}}"], { timeout: 10_000 });
    } catch (error) {
      const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
      return missing ? "Docker is not installed." : "Docker is not running.";
    }
    const found = await docker(["image", "inspect", image]).catch(() => null);
    return found ? null : `The image ${image} is missing. Run "pnpm labs:setup" once.`;
  }

  async start(spec: InstanceSpec): Promise<Instance> {
    // A new name each time, because Docker may still be removing the last container of this session.
    const name = `arcadedb-lab-${spec.session.slice(0, 12)}-${randomBytes(4).toString("hex")}`;
    const env = { ...process.env, LAB_ROOT_PASSWORD: spec.rootPassword, LAB_GROUPS: spec.groups };
    try {
      await docker(runArguments(spec, name, this.group), { env, timeout: limits.startMs });
    } catch (error) {
      await this.remove(name);
      throw new Error(`Docker could not start the session. ${reason(error)}`, { cause: error });
    }
    const connect = () => spawn("docker", ["exec", "-i", name, "nc", "127.0.0.1", "2480"]);
    const agent = new PipeAgent(connect);
    return {
      name,
      agent,
      connections: (most) => new PipeAgent(connect, most, most),
      running: async () => {
        const state = await docker(["inspect", "--format", "{{.State.Running}}", name]).catch(() => "");
        return state.trim() === "true";
      },
      run: async (command, most = 1_000_000) => {
        const options = { timeout: 20_000, maxBuffer: most, encoding: "buffer" as const };
        return (await start("docker", ["exec", name, ...command], options)).stdout;
      },
      remove: async () => {
        agent.destroy();
        await this.remove(name);
      },
    };
  }

  async sweep(alive: (session: string) => boolean): Promise<number> {
    const list = await docker([
      "ps",
      "--all",
      ...["--filter", `label=${label}`],
      ...["--filter", `label=arcadedb-lab.group=${this.group}`],
      ...["--format", `{{.Names}} {{.Label "${label}"}}`],
    ]);
    const found = list.split("\n").flatMap((line) => {
      const [name, session] = line.trim().split(" ");
      return name && session && !alive(session) ? [name] : [];
    });
    await Promise.all(found.map((name) => this.remove(name)));
    return found.length;
  }

  private async remove(name: string) {
    await docker(["rm", "--force", "--volumes", name]).catch(() => undefined);
  }
}
