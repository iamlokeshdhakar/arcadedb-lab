import type { Agent } from "node:http";

export interface InstanceSpec {
  /** The session it belongs to. It becomes part of the name. */
  session: string;
  image: string;
  /** Java settings for ArcadeDB, without secrets. */
  settings: string[];
  rootPassword: string;
  /** The content of server-groups.json. */
  groups: string;
}

/** One running ArcadeDB. Nothing outside the runner can reach it. */
export interface Instance {
  name: string;
  agent: Agent;
  /** More connections, for a measurement. The caller ends them. */
  connections(most: number): Agent;
  /** False once it has ended, for example because it ran out of memory. */
  running(): Promise<boolean>;
  /**
   * Runs a command inside and returns what it writes, `most` bytes at the most. Only the runner's own commands,
   * see files.ts: nothing that a learner sends becomes part of one without a check.
   */
  run(command: string[], most?: number): Promise<Buffer>;
  /** Removes it with everything it stored. */
  remove(): Promise<void>;
}

/** What the runner needs from a container engine. Another engine needs only another driver. */
export interface Driver {
  /** Says what is missing, or null when sessions can start. */
  problem(image: string): Promise<string | null>;
  start(spec: InstanceSpec): Promise<Instance>;
  /** Removes instances that no living session owns, and returns how many there were. It asks after it looked. */
  sweep(alive: (session: string) => boolean): Promise<number>;
}
