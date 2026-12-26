import type { Page } from "@playwright/test";
import { expect, test } from "./helpers";

const panel = (page: Page) =>
  page.getByRole("region", { name: /^(About this view|The part you chose|The steps)$/ });
const map = (page: Page) => page.locator('[role="group"]:has([data-part])');
const part = (page: Page, id: string) => page.locator(`button[data-part="${id}"]`);
const heading = (page: Page) => panel(page).getByRole("heading", { level: 3 }).first();

test("a part opens with its definition, and closes again", async ({ page, hasTouch }) => {
  const press = hasTouch ? "tap" : "click";
  await page.goto("/architecture");
  await expect(heading(page)).toHaveText("What is ArcadeDB made of?");
  await part(page, "wal")[press]();
  await expect(page).toHaveURL(/\/architecture\?part=wal$/);
  await expect(heading(page)).toHaveText("Write-ahead log");
  await expect(heading(page)).toBeFocused();
  await expect(part(page, "wal")).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page)).toContainText("A file where changes are written first");
  await expect(panel(page).locator("summary").first()).toBeVisible();

  await panel(page).getByRole("button", { name: "Close this part" })[press]();
  await expect(page).toHaveURL(/\/architecture$/);
  await expect(heading(page)).toHaveText("What is ArcadeDB made of?");
  await expect(part(page, "wal")).toBeFocused();
});

test("a part leads to its neighbors, to other views and to a lesson", async ({ page }) => {
  await page.goto("/architecture?view=storage&part=wal");
  await expect(heading(page)).toHaveText("Write-ahead log");
  await panel(page).getByRole("button", { name: "Recovery" }).click();
  await expect(page).toHaveURL(/view=storage&part=recovery$/);
  await expect(heading(page)).toHaveText("Recovery");
  await panel(page).getByRole("button", { name: "Overview" }).click();
  await expect(page).toHaveURL(/\/architecture\?part=recovery$/);
  await expect(page.getByRole("button", { name: "Overview", exact: true }).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.goBack();
  await page.goBack();
  await expect(heading(page)).toHaveText("Write-ahead log");
  await panel(page)
    .getByRole("link", { name: /The WAL, and why/ })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("The WAL");
});

test("every view and every part of it opens", async ({ page }) => {
  await page.goto("/architecture");
  const views = page.getByRole("group", { name: "Views of the map" }).getByRole("button");
  await expect(views).toHaveCount(7);
  for (const view of await views.all()) {
    await view.click();
    await expect(view).toHaveAttribute("aria-pressed", "true");
    const ids = await page
      .locator("button[data-part]")
      .evaluateAll((all) => all.map((element) => element.dataset.part ?? ""));
    expect(ids.length).toBeGreaterThan(8);
    for (const id of ids) {
      await part(page, id).evaluate((element: HTMLElement) => element.click());
      await expect(page).toHaveURL(new RegExp(`part=${id}$`));
      await expect(heading(page)).not.toBeEmpty();
    }
    await page.keyboard.press("Escape");
    await expect(page).not.toHaveURL(/part=/);
  }
});

test("a question runs step by step", async ({ page }) => {
  await page.goto("/architecture");
  await page.getByRole("button", { name: "When is a change really safe?" }).click();
  await expect(page).toHaveURL(/\?flow=write$/);
  await expect(panel(page)).toContainText("Step 1 of 7");
  await expect(panel(page).getByRole("button", { name: "Back" })).toBeDisabled();
  await panel(page).getByRole("button", { name: "Next step" }).click();
  await expect(panel(page)).toContainText("Step 2 of 7");
  await expect(page).toHaveURL(/\?flow=write&step=2$/);
  // The parts of the step are lit, and the others are quiet.
  await expect(part(page, "locks")).toHaveAttribute("data-state", "lit");
  await expect(part(page, "wal")).toHaveAttribute("data-state", "quiet");
  await panel(page)
    .getByRole("button", { name: /^Step 7/ })
    .click();
  await expect(panel(page)).toContainText("And if the power fails?");
  await panel(page).getByRole("button", { name: "Start again" }).click();
  await expect(panel(page)).toContainText("Step 1 of 7");
});

test("the steps play by themselves until someone pauses them", async ({ page }) => {
  await page.clock.install();
  await page.goto("/architecture?flow=request");
  await panel(page).getByRole("button", { name: "Play" }).click();
  await page.clock.runFor(7100);
  await expect(panel(page)).toContainText("Step 2 of 5");
  await panel(page).getByRole("button", { name: "Pause" }).click();
  await page.clock.runFor(15000);
  await expect(panel(page)).toContainText("Step 2 of 5");
});

test("the map works without a mouse", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "The parts stand in a list there, without places");
  await page.goto("/architecture");
  // One stop for the Tab key, and arrow keys from there.
  await expect(page.locator('button[data-part][tabindex="0"]')).toHaveCount(1);
  await part(page, "embedded").focus();
  await page.keyboard.press("ArrowRight");
  await expect(part(page, "studio")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(part(page, "server")).toBeFocused();
  await page.keyboard.press("End");
  await expect(part(page, "follower")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Follower");
  await expect(heading(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(part(page, "follower")).toBeFocused();
});

test("the lines show in a wide window, and a list takes their place in a narrow one", async ({
  page,
}, info) => {
  await page.goto("/architecture");
  const lines = map(page).locator("svg").last();
  await expect(lines).toBeVisible({ visible: info.project.name === "desktop" });
  const boxes = await page.locator("button[data-part]").evaluateAll((all) =>
    all.map((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom, cut: element.scrollWidth > element.clientWidth + 1 };
    }),
  );
  expect(boxes.filter((box) => box.cut)).toEqual([]);
  for (const [index, one] of boxes.entries())
    for (const two of boxes.slice(index + 1)) {
      const apart =
        one.right <= two.left || two.right <= one.left || one.bottom <= two.top || two.bottom <= one.top;
      expect(apart).toBe(true);
    }
});

test("the open part stays in sight", async ({ page }) => {
  await page.goto("/architecture");
  await part(page, "engine").scrollIntoViewIfNeeded();
  await part(page, "engine").evaluate((element: HTMLElement) => element.click());
  await expect(heading(page)).toHaveText("Engine");
  await expect(heading(page)).toBeInViewport();
});

test("the map can be made larger", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "Only the map with lines has sizes");
  await page.goto("/architecture");
  const width = async () => (await part(page, "engine").boundingBox())?.width ?? 0;
  const before = await width();
  await page.getByRole("button", { name: "Larger" }).click();
  expect(await width()).toBeCloseTo(before * 1.25, 0);
  await page.getByRole("button", { name: "Fit" }).click();
  expect(await width()).toBeCloseTo(before, 0);
  await expect(page.getByRole("button", { name: "Smaller" })).toBeDisabled();
});

test("the search finds a part and opens it", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("/");
  await page.getByRole("searchbox").fill("page writer");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Page writer/ })
    .click();
  await expect(page).toHaveURL(/\/architecture\?part=page-writer$/);
  await expect(heading(page)).toHaveText("Page writer");
});

test("Home and lesson 1.2.2 lead to the map", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("main")
    .getByRole("link", { name: /What if one server isn’t enough/ })
    .click();
  await expect(page).toHaveURL(/\/architecture\?view=cluster$/);
  await expect(heading(page)).toHaveText("What if one server isn’t enough?");
  await page.goto("/learn/fundamentals/the-big-picture-server-engine-and-files");
  await expect(page.locator('a[href="/architecture"]', { hasText: "map of the architecture" })).toHaveCount(
    1,
  );
});

test("everything is there without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/architecture");
  await expect(page.getByRole("button", { name: "Next step" })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Views of the map" })).toBeHidden();
  await page.locator('a[data-part="wal"]').click();
  await expect(page).toHaveURL(/#part-wal$/);
  await expect(page.locator("#part-wal")).toContainText("A file where changes are written first");
  await context.close();
});
