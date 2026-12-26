import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./helpers";

/**
 * The labs with real databases. Start the runner first, then:
 *   LAB_E2E_LIVE=1 pnpm test:e2e labs-live --workers 1
 */
test.skip(!process.env.LAB_E2E_LIVE, "needs a lab runner");
test.describe.configure({ timeout: 60_000 });

const run = (page: Page) => page.getByRole("button", { name: /^(Start and run|Load and run|Run)$/ });
const next = (page: Page) => page.getByRole("button", { name: /^Next:/ });
// A failed test must not keep a place from the next one.
test.afterEach(async ({ page, baseURL }) => {
  const headers = { origin: baseURL ?? "" };
  const left = (await (await page.request.get("/api/labs/sessions")).json()) as { id: string }[];
  for (const { id } of left) await page.request.delete(`/api/labs/sessions/${id}`, { headers });
});

const endAll = async (page: Page) => {
  await page.getByRole("button", { name: "End", exact: true }).click();
  await expect(page.getByText("No database yet.")).toBeVisible();
};

async function noProblems(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  // The floating bar covers a control until the reader scrolls. The other tests measure that case.
  expect(
    violations.filter(({ id }) => id !== "target-size").map(({ id, nodes }) => `${id}: ${nodes[0]?.target}`),
  ).toEqual([]);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide).toBe(false);
}

test("Playground: first record, a free statement, a refusal, databases, start over", async ({ page }) => {
  await page.goto("/labs/arcadedb-playground");
  await expect(page.getByText("No database yet.")).toBeVisible();
  await run(page).click();
  await expect(page.getByText(/^Live/)).toBeVisible({ timeout: 30_000 });
  await next(page).click();
  await run(page).click();
  await page.getByRole("button", { name: "#1:0" }).click();
  await expect(page.getByRole("region", { name: "Record #1:0" })).toContainText('"beaches": 40');
  const stored = page.getByRole("region", { name: "What is stored now" });
  await expect(stored).toContainText("City_0, 1 record");
  await noProblems(page);

  await page.getByText("Write a statement with a form").click();
  await page.getByLabel("Property").first().fill("name");
  await page.getByLabel("Value").first().fill("O'Neil <b>");
  await page.getByRole("button", { name: "Write it" }).last().click();
  await run(page).click();
  await expect(page.getByRole("cell", { name: "O'Neil <b>" })).toBeVisible();

  await page.getByRole("textbox", { name: "SQL" }).fill("BACKUP DATABASE");
  await run(page).click();
  await expect(page.getByRole("heading", { name: "The lab doesn’t allow this" })).toBeVisible();

  await stored.getByLabel("New database").fill("second");
  await stored.getByRole("button", { name: "Create" }).click();
  await expect(stored).toContainText("No types yet.");
  await stored.getByRole("button", { name: "Drop second" }).click();
  await stored.getByRole("button", { name: "Yes, drop it" }).click();
  await expect(stored).toContainText("City_0, 2 records");

  await page.reload();
  await expect(page.getByText(/^Running, for you alone/)).toBeVisible();
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Yes, start over" }).click();
  await expect(stored).toContainText("No types yet.");
  await endAll(page);
});

test("Graph: build, connect and walk", async ({ page }) => {
  await page.goto("/labs/graph-visualizer");
  await page.getByRole("button", { name: "Start ArcadeDB" }).click();
  await expect(page.getByText("1 vertex and 0 edges.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("textbox", { name: "Name" }).fill("Zoe");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("2 vertices and 0 edges.")).toBeVisible();
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText("2 vertices and 1 edge.")).toBeVisible();
  await page.getByRole("button", { name: "Walk", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Zoe" }).first()).toBeVisible();
  await noProblems(page);
  await endAll(page);
});

test("Query: a comparison of two plans", async ({ page }) => {
  await page.goto("/labs/query-playground/with-and-without-an-index");
  await run(page).click();
  await expect(page.getByText("Reads every Book and keeps what fits").first()).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Keep for comparison" }).click();
  await next(page).click();
  await run(page).click();
  await next(page).click();
  await run(page).click();
  const compare = page.getByRole("region", { name: "Comparison" });
  await expect(compare).toContainText("Reads every Book and keeps what fits");
  await expect(compare).toContainText("Finds");
  await noProblems(page);

  await page.getByLabel("Parameters, as JSON").fill("{");
  await expect(run(page)).toBeDisabled();
  await endAll(page);
});

test("with no free place the lab says so and offers the recorded run", async ({ page, browser, baseURL }) => {
  // Four learners take every place of this computer.
  const others = await Promise.all(Array.from({ length: 4 }, () => browser.newContext()));
  const start = (request: typeof page.request) =>
    request.post(`${baseURL}/api/labs/sessions`, {
      headers: { origin: baseURL ?? "" },
      data: { scenario: "first-type-and-record" },
    });
  const held = await Promise.all(others.map(({ request }) => start(request)));
  expect(held.map((answer) => answer.status())).toEqual([200, 200, 200, 200]);
  await page.goto("/labs/arcadedb-playground");
  await run(page).click();
  await expect(page.getByText("All databases of this computer are in use.")).toBeVisible();
  await page.getByRole("button", { name: "Show the recorded answer" }).click();
  await expect(page.getByText(/^Recorded/)).toBeVisible();

  for (const [index, { request }] of others.entries()) {
    const { id } = (await held[index]?.json()) as { id: string };
    await request.delete(`${baseURL}/api/labs/sessions/${id}`, { headers: { origin: baseURL ?? "" } });
  }
  await page.getByRole("button", { name: "Try again" }).click();
  await run(page).click();
  await expect(page.getByText(/^Live/)).toBeVisible({ timeout: 30_000 });
  await endAll(page);
  await Promise.all(others.map((context) => context.close()));
});
