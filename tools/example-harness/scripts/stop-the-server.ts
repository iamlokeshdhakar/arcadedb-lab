import type { Script } from "../src/script.ts";

const script: Script = async ({ program }) => {
  if (!program) throw new Error("No server is running in a terminal");
  return program.interrupt();
};

export default script;
