import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Counter");
  await server.rows("Counter", "CREATE DOCUMENT TYPE Visit");
  await server.rows("Counter", "INSERT INTO Visit SET n = 0");
  const answers: number[] = [];
  const client = async () => {
    for (let i = 0; i < 50; i++) {
      answers.push((await server.command("Counter", "sql", "UPDATE Visit SET n = n + 1")).status);
    }
  };
  await Promise.all(Array.from({ length: 16 }, client));
  const count = (status: number) => answers.filter((answer) => answer === status).length;
  const [visit] = await server.rows("Counter", "SELECT n FROM Visit");
  return [
    `Sent: ${answers.length}`,
    `Answered 200: ${count(200)}`,
    `Answered 503: ${count(503)}`,
    `The counter equals the number of 200 answers: ${visit?.n === count(200) ? "yes" : "no"}`,
  ].join("\n");
};

export default script;
