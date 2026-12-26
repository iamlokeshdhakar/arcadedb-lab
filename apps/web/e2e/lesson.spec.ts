import type { Page } from "@playwright/test";
import { expect, fixture, readAs, test } from "./helpers";

/** The title on the first step. Later steps keep one for screen readers only. */
const title = (page: Page) => page.locator("#start h1");
const heading = "Two numbers name a record.";

test("a lesson opens one step at a time", async ({ page }) => {
  await page.goto(fixture);
  const step = page.getByRole("button", { name: /^Step \d+ of/ });
  await expect(title(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: heading })).toBeHidden();
  await expect(page.getByRole("button", { name: "Previous step" })).toBeDisabled();

  await page.getByRole("button", { name: "Begin" }).click();
  await expect(page.getByRole("heading", { name: heading })).toBeInViewport();
  await expect(title(page)).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Template check");
  await expect(step).toContainText("Step 2 of");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");

  await page.getByRole("button", { name: "Previous step" }).click();
  await expect(title(page)).toBeInViewport();
});

test("a link to a part opens the step that holds it", async ({ page }) => {
  await page.goto(`${fixture}#sources`);
  await expect(page.getByRole("heading", { name: "Sources and further reading." })).toBeInViewport();
  await expect(title(page)).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sources and further reading." })).toBeInViewport();
});

test("one page shows everything, and the choice stays", async ({ page }) => {
  await page.goto(fixture);
  await page.getByRole("button", { name: "All on one page" }).click();
  await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Check yourself." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Check yourself." })).toBeVisible();
  await page.getByRole("button", { name: "Step by step" }).click();
  await expect(page.getByRole("heading", { name: "Check yourself." })).toBeHidden();
});

test("on one page, the controls follow the reader", async ({ page }) => {
  await readAs(page, "page");
  await page.goto(fixture);
  await page.locator("#self-check").evaluate((element) => {
    element.scrollIntoView();
  });
  await expect(page.getByRole("button", { name: /^Step \d+ of/ })).toContainText("Check yourself");
});

test("without scripts the whole lesson shows", async ({ browser }, info) => {
  const context = await browser.newContext({ ...info.project.use, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(fixture);
  await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Check yourself." })).toBeVisible();
  await context.close();
});

test("the theme changes, and it is set before the page shows", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("banner").getByRole("switch", { name: "Dark theme" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.goto("/labs", { waitUntil: "commit" });
  await page.waitForSelector("body");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("banner").getByRole("switch", { name: "Dark theme" })).toBeChecked();
});
