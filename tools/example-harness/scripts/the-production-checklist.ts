import type { Script } from "../src/script.ts";

/** The list that a server in production mode prints when it starts. */
const script: Script = ({ server }) => {
  const lines = (server?.output ?? "").split("\n");
  const list = lines.filter((line) => / {2}- .*(\[|Consider)/.test(line));
  return Promise.resolve(list.map((line) => line.slice(line.indexOf("  - ") + 2)).join("\n"));
};

export default script;
