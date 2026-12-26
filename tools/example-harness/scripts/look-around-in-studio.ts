import type { Script } from "../src/script.ts";
import { picture, studio } from "../src/studio.ts";

const words = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

const script: Script = async ({ version }) => {
  const page = studio();
  await page.locator("#tab-database-sel").click();
  // The list on the left was read before City existed, and it is not read again by itself.
  await page.locator("button:visible:has(.fa-sync)").first().click();
  const city = page
    .locator("a:visible, span:visible, button:visible")
    .filter({ hasText: /^\s*City\s*1\s*$/ })
    .first();
  await city.waitFor();
  const found = words(await city.textContent()).replace(/^City\s*/, "City ");
  await city.click();
  await picture("database", version);

  await page.locator("#tab-server-sel").click();
  const name = page.getByText(/v\.\d+\.\d+\.\d+/).first();
  // On 26.9.1 the first answer takes several seconds: MetricMeter counts up from 1970.
  await name.waitFor({ timeout: 45_000 });
  await page.getByText("Read Cache", { exact: true }).first().waitFor();
  const shown = /v\.\d+\.\d+\.\d+/.exec(words(await name.textContent()))?.[0];
  await picture("server", version);
  return `Database: ${found}\nServer: ${shown}`;
};

export default script;
