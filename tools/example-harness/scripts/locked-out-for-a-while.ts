import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Cafe");
  const databases = { Cafe: ["readonly"] };
  await server.request("POST", "server/users", { name: "report", password, databases });
  const ask = (given: string) => {
    const authorization = `Basic ${Buffer.from(`report:${given}`).toString("base64")}`;
    return server.request("GET", "databases", undefined, { authorization });
  };
  const first = await ask(password);
  if (first.status !== 200) throw new Error(`The right password got ${first.status}`);
  let wrong = 0;
  for (let i = 0; i < 10; i++) wrong = (await ask("not the password")).status;
  const right = await ask(password);
  return `Wrong password: ${wrong}\nRight password, right after that: ${right.status}\n${right.body.detail ?? ""}`;
};

export default script;
