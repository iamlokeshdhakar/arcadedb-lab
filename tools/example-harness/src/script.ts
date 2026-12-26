import type { LabServer } from "./server.ts";
import type { TerminalProgram } from "./processes.ts";

/** What a script of the folder scripts/ can use. */
export interface ScriptContext {
  version: string;
  /** The running server of the session. Only for an example that needs one. */
  server: LabServer | undefined;
  /** The program that an earlier example left running. */
  program: TerminalProgram | undefined;
  password: string;
  /** The folder of the session. It is removed afterwards. */
  folder: string;
  /** One more fresh installation, not started. */
  install: () => Promise<LabServer>;
}

/** Carries out the steps and returns what a reader would see. It throws when a step fails. */
export type Script = (context: ScriptContext) => Promise<string>;
