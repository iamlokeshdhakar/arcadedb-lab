import { expect, readAs, test, written } from "./helpers";
import type { Page } from "@playwright/test";

test.beforeEach(({ page }) => readAs(page, "page"));

const [, studio = "", http = "", install = ""] = written;
const example = (page: Page, id: string) => page.locator(`#example-${id}`);

test("an example shows its recorded run on a click", async ({ page }) => {
  await page.goto(http);
  const figure = page.locator("figure[id^=example-]").filter({ hasText: "The recorded run" }).first();
  await expect(figure.getByText("Tested")).toBeVisible();
  const file = figure.getByText(/arcadedb-.*\.tar\.gz/).first();
  await expect(file).toBeHidden();
  await figure.getByText("The recorded run").click();
  await expect(file).toBeVisible();
});

test("a command that nobody has run says so and why", async ({ page }) => {
  await page.goto(install);
  const figure = example(page, "start-with-docker");
  await expect(figure.getByText("Not tested", { exact: true })).toBeVisible();
  await expect(figure.getByText("could not reach Docker Hub")).toBeVisible();
  await expect(figure.getByText("The recorded run")).toHaveCount(0);
});

test("a picture of Studio loads and has a text", async ({ page }) => {
  await page.goto(studio);
  const picture = page.getByRole("img", { name: /The Query tab of Studio/ });
  await picture.scrollIntoViewIfNeeded();
  await expect.poll(() => picture.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBe(1280);
});

test("sources name the exact commit", async ({ page }) => {
  await page.goto(http);
  const region = page.getByRole("region", { name: "Sources and further reading." });
  await region.getByText("Show the sources").click();
  const links = await region
    .getByRole("link")
    .evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href));
  expect(links.length).toBeGreaterThan(3);
  for (const href of links) expect(href).toMatch(/\/blob\/[0-9a-f]{40}\/.*#L\d+/);
});

test("every page says which release it was checked on", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toContainText(/Checked on ArcadeDB \d+\.\d+\.\d+/);
});

test("a written lesson can be completed", async ({ page }) => {
  await page.goto(http);
  await page.getByRole("button", { name: "Mark as completed" }).click();
  await expect(page.getByText("Completed. It is saved in this browser.")).toBeVisible();
  await page.goto("/learn/fundamentals");
  await expect(page.getByText("1 of 10 written lessons done")).toBeVisible();
});
