import type { Script } from "../src/script.ts";
import { studio } from "../src/studio.ts";

const script: Script = async () => {
  const page = studio();
  await page.locator("#tab-database-sel").click();
  await page.getByRole("button", { name: "Create Empty Database" }).click();
  const dialog = page.locator("#globalModalDialog");
  await dialog.getByLabel("Enter the database name:").fill("Tour");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  // The name stands in the selector beside the user.
  const chosen = page
    .locator("button:visible, a:visible, .dropdown-toggle:visible")
    .filter({ hasText: /^\s*Tour/ });
  await chosen.first().waitFor();
  return ((await chosen.first().textContent()) ?? "").replace(/\(\d+\)/, "").trim();
};

export default script;
