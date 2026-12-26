import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, fixture, pages, readAs, test } from "./helpers";

/**
 * The floating controls of a lesson cover whatever lies under them until the reader scrolls.
 * A link found there is measured again in the middle of the window and near its top, where the
 * open list of steps leaves room.
 */
async function isLargeInTheOpen(page: Page, selector: string) {
  return page.locator(selector).evaluate((element) => {
    const before = window.scrollY;
    const fine = [window.innerHeight / 2, 150].some((place) => {
      window.scrollBy(0, element.getBoundingClientRect().top - place);
      const box = element.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + 4, box.top + box.height / 2);
      return box.width >= 24 && box.height >= 24 && top !== null && element.contains(top);
    });
    window.scrollTo(0, before);
    return fine;
  });
}

async function problems(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  const found: string[] = [];
  for (const { id, nodes } of violations) {
    for (const node of nodes) {
      const target = node.target.join(" ");
      if (id === "target-size" && (await isLargeInTheOpen(page, target))) continue;
      found.push(`${id}: ${target}`);
    }
  }
  return found;
}

/** Without the short change of color, which the checks could catch halfway. */
async function switchTheme(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("banner").getByRole("switch", { name: "Dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
}

for (const path of pages) {
  test(`${path} passes the automatic checks in both themes`, async ({ page }) => {
    await readAs(page, "page");
    await page.goto(path);
    expect(await problems(page)).toEqual([]);
    await switchTheme(page);
    expect(await problems(page)).toEqual([]);
  });
}

test("each step of a lesson passes on its own", async ({ page }) => {
  await page.goto(fixture);
  const next = page.getByRole("button", { name: "Next", exact: true });
  await page.getByRole("button", { name: "Begin" }).click();
  for (let step = 2; ; step++) {
    expect(await problems(page), `step ${step}`).toEqual([]);
    if (!(await next.isVisible())) break;
    await next.click();
  }
  await expect(page.getByRole("button", { name: "Mark as completed" })).toBeVisible();
});

test("the search passes while it shows results", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox").fill("index");
  await expect(page.getByRole("dialog").getByRole("listitem").first()).toBeVisible();
  expect(await problems(page)).toEqual([]);
});

test("the open menu and list of steps pass", async ({ page }) => {
  await page.goto(fixture);
  await page.getByRole("button", { name: /^Step 1 of/ }).click();
  await expect(page.getByRole("navigation", { name: "Steps of this lesson" })).toBeVisible();
  expect(await problems(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  expect(await problems(page)).toEqual([]);
});

test("a checked answer passes", async ({ page }) => {
  await readAs(page, "page");
  await page.goto(fixture);
  await page.getByRole("radio", { name: "Page 1", exact: true }).check();
  await page.getByRole("button", { name: "Check the answer" }).first().click();
  await expect(page.getByText("Not quite.")).toBeVisible();
  expect(await problems(page)).toEqual([]);
});
