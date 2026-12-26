import type { Page } from "@playwright/test";
import { expect, fixture, isWide, readAs, test } from "./helpers";

const focused = (page: Page) => page.locator(":focus");

/** Presses Tab until the wanted element has focus. */
async function tabTo(page: Page, name: string | RegExp, limit = 90) {
  const matches = (text: string) => (typeof name === "string" ? text === name : name.test(text));
  for (let press = 0; press < limit; press++) {
    await page.keyboard.press("Tab");
    const text = await focused(page).evaluate(
      (element) => element.getAttribute("aria-label") ?? (element as HTMLElement).innerText.trim(),
    );
    if (matches(text)) return;
  }
  throw new Error(`${String(name)} was not reached with ${limit} presses of Tab`);
}

test("the skip link jumps past the navigation", async ({ page }) => {
  await page.goto("/learn");
  await page.keyboard.press("Tab");
  await expect(focused(page)).toHaveText("Skip to content");
  await expect(focused(page)).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(focused(page)).toHaveText("See the path");
});

test("sections, a level and a lesson open with Tab and Enter", async ({ page }) => {
  await page.goto("/");
  if (isWide(page)) {
    await tabTo(page, "Learn");
  } else {
    await tabTo(page, "Menu");
    await page.keyboard.press("Enter");
    await tabTo(page, /^Learn/);
  }
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/learn$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.locator("main").focus();
  await tabTo(page, /^03\s+Data organization/);
  await page.keyboard.press("Enter");
  await tabTo(page, "Go to level 3");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/data-organization$/);

  await page.locator("main").focus();
  await tabTo(page, "Buckets.");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/data-organization\/buckets/);
});

test("focus is always visible", async ({ page }) => {
  await readAs(page, "page");
  await page.goto(fixture);
  let stops = 0;
  for (; stops < 80; stops++) {
    await page.keyboard.press("Tab");
    // After the last control the focus returns to the browser.
    if ((await focused(page).count()) === 0) break;
    const visible = await focused(page).evaluate((element) => {
      const own = getComputedStyle(element);
      const after = getComputedStyle(element, "::after");
      return [own, after].some(
        (style) => style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2,
      );
    });
    expect(visible, await focused(page).evaluate((element) => element.outerHTML.slice(0, 120))).toBe(true);
  }
  expect(stops).toBeGreaterThanOrEqual(25);
});

test("the menu keeps focus, closes with Escape and returns it", async ({ page }) => {
  test.skip(isWide(page), "Only windows below 900 px have a menu");
  await page.goto("/labs");
  await tabTo(page, "Menu");
  await page.keyboard.press("Enter");
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  for (let press = 0; press < 14; press++) {
    await page.keyboard.press("Tab");
    // Focus may leave for the browser's own controls, but never for the page behind.
    expect(await page.evaluate(() => document.activeElement?.closest("dialog, body")?.tagName)).toMatch(
      /DIALOG|BODY/,
    );
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest("main, footer")))).toBe(false);
  }
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeFocused();
});

test("the search works without a mouse", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("/");
  const search = page.getByRole("dialog", { name: "Search the curriculum" });
  await expect(search.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("supernode");
  await expect(search.getByRole("status")).toHaveText(/result/);
  await page.keyboard.press("ArrowDown");
  await expect(focused(page)).toContainText("Supernodes, striping and deleting edges");
  await page.keyboard.press("ArrowUp");
  await expect(search.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/supernodes-striping-and-deleting-edges/);
  await expect(search).toBeHidden();
});

test("the self-check and the completion work without a mouse", async ({ page }) => {
  await readAs(page, "page");
  await page.goto(fixture);
  await page.getByRole("radio", { name: "Page 1", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Page 2", exact: true })).toBeChecked();
  await page.keyboard.press("Enter");
  await expect(page.getByText("That’s right.")).toBeVisible();

  await page.getByRole("button", { name: "Mark as completed" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Completed. It is saved in this browser.")).toBeVisible();
});

test("a lesson is read step by step without a mouse", async ({ page }) => {
  await page.goto(fixture);
  await tabTo(page, "Begin");
  await page.keyboard.press("Enter");
  // The heading of the new step has the focus, so a screen reader reads it next.
  await expect(focused(page)).toHaveText("Two numbers name a record.");
  await tabTo(page, /^STEP 2 OF|^Step 2 of/);
  await page.keyboard.press("Enter");
  await tabTo(page, /Limits and trade-offs/);
  await page.keyboard.press("Enter");
  await expect(focused(page)).toHaveText("Limits and trade-offs.");
  await expect(page).toHaveURL(/#limits$/);
});
