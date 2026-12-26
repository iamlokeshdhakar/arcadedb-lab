import { expect, fixture, planned, readAs, test } from "./helpers";

test("a lesson can be completed, and it stays completed", async ({ page }) => {
  await readAs(page, "page");
  await page.goto(fixture);
  await page.getByRole("button", { name: "Mark as completed" }).click();
  await page.reload();
  await expect(page.getByText("Completed. It is saved in this browser.")).toBeVisible();
  await page.getByRole("button", { name: "Mark as not completed" }).click();
  await expect(page.getByRole("button", { name: "Mark as completed" })).toBeVisible();
});

test("a lesson that changed since says so", async ({ page }) => {
  await readAs(page, "page");
  await page.addInitScript(() => {
    const entry = {
      visitedAt: "2026-01-01T00:00:00Z",
      completedAt: "2026-01-01T00:00:00Z",
      completedRevision: 0.5,
    };
    localStorage.setItem(
      "arcadedb-lab.progress.v1",
      JSON.stringify({ lessons: { "template-check": entry }, last: null }),
    );
  });
  await page.goto(fixture);
  await expect(page.getByText("This lesson was updated since you completed it.")).toBeVisible();
});

test("Home continues at the part that was read last", async ({ page }) => {
  await page.goto(fixture);
  await page.getByRole("button", { name: /^Step 1 of/ }).click();
  await page.getByRole("button", { name: /Limits and trade-offs/ }).click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("arcadedb-lab.progress.v1")))
    .toContain("Limits and trade-offs");
  await page.goto("/");
  const link = page.getByRole("link", { name: /Template check/ });
  await expect(link).toContainText("at “Limits and trade-offs”");
  await link.click();
  await expect(page.locator("#limits")).toBeInViewport();
});

test("opened lessons are marked, and progress can be cleared", async ({ page }) => {
  await page.goto(planned);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("arcadedb-lab.progress.v1")))
    .toContain("how-a-vertex-stores-its-edges-and-how-the-lists-grow");
  await page.goto("/learn/graph");
  await expect(page.getByRole("main").getByText("Opened")).toBeVisible();
  await page.goto("/");
  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Clear progress" }).click();
  await expect(page.getByText("Begin here")).toBeVisible();
  await page.goto("/learn/graph");
  await expect(page.getByRole("main").getByText("Opened")).toBeHidden();
});
