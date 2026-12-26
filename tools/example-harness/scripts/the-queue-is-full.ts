import { load } from "../src/load.ts";
import { purchases } from "../src/purchases.ts";
import type { Script } from "../src/script.ts";

const script: Script = async ({ server, password }) => {
  if (!server) throw new Error("This script needs a server");
  await purchases(server, "Shop", 100_000);
  const command = "SELECT sum(price) AS total FROM Purchase WHERE customer = :customer";
  const body = { language: "sql", command, params: { customer: 1 } };
  const lines: string[] = [];
  for (const clients of [4, 16]) {
    const { rate, others } = await load({
      clients,
      seconds: 4,
      password,
      next: () => ({ path: "query/Shop", body }),
    });
    const refused = [...others.keys()].map((status) => `some answered ${status}`).join();
    lines.push(
      `${clients} clients: ${rate > 0 ? "answers with 200" : "no answers"}, ${refused || "none refused"}`,
    );
  }
  // One question more while the others keep the server busy, to see the text of a refusal.
  const busy = load({ clients: 16, seconds: 3, password, next: () => ({ path: "query/Shop", body }) });
  let text = "";
  for (let attempt = 0; attempt < 500 && !text; attempt++) {
    const answer = await server.request("POST", "query/Shop", body);
    if (answer.status === 503) text = `${answer.body.exception}`.replace(/^.*\./, "");
  }
  await busy;
  return `${lines.join("\n")}\nThe refusal: ${text}`;
};

export default script;
