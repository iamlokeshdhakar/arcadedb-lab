import type { Script } from "../src/script.ts";
import { picture, studio } from "../src/studio.ts";

const script: Script = async ({ version }) => {
  const page = studio();
  await page.locator("#tab-query-sel").click();
  const run = async (statement: string) => {
    await page.getByTitle("Clear query").click();
    await page.locator(".CodeMirror:visible").first().click();
    await page.keyboard.type(statement);
    const answer = page.waitForResponse((response) =>
      /\/api\/v1\/(command|query)\/Tour/.test(response.url()),
    );
    await page.getByTitle("Run (Ctrl+Enter)").click();
    const { status } = await answer.then(async (response) => ({ status: response.status() }));
    if (status !== 200) throw new Error(`${statement}: HTTP ${status}`);
  };
  await run("CREATE DOCUMENT TYPE City");
  await run("INSERT INTO City SET name = 'Pune', visits = 3");
  await run("SELECT name, visits FROM City");

  const row = page.locator("#result tbody tr").first();
  await row.filter({ hasText: "Pune" }).waitFor();
  const cells = (await row.locator("td").allTextContents()).map((text) => text.trim()).filter(Boolean);
  const count = await page.locator("#result-num").textContent();
  await picture("query", version);

  await page.locator("#tab-json-sel").click();
  const json = await page.locator("#tab-json").evaluate((tab) => {
    const editor = tab.querySelector(".CodeMirror") as
      (Element & { CodeMirror: { getValue(): string } }) | null;
    return editor?.CodeMirror.getValue() ?? tab.querySelector("textarea")?.value ?? "";
  });
  const name = /"name": ?"Pune"/.exec(json)?.[0] ?? "not found";
  await page.locator("#tab-table-sel").click();
  return `Returned ${count} records\nTable: ${cells.join(" ")}\nJson: ${name}`;
};

export default script;
