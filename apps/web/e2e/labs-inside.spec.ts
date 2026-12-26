import type { Page } from "@playwright/test";
import { expect, test } from "./helpers";

/** The labs that look inside, measure and simulate, without a lab runner. `labs-api.spec.ts` asks real databases. */
test.skip(Boolean(process.env.LAB_E2E_LIVE), "the recorded runs show without a runner only");

const step = (page: Page, name: string | RegExp) =>
  page.getByRole("list", { name: "Steps" }).getByRole("button", { name });

test("Transactions: two copies, and why a commit is refused", async ({ page }) => {
  await page.goto("/labs/transaction-simulator/the-update-that-got-lost");
  const board = page.getByRole("region", { name: "What each one sees" });
  await expect(board).toContainText("left 10");
  await step(page, /^10\. A commits/).click();
  await page.getByRole("button", { name: "Show the recorded step" }).click();
  await expect(board).toContainText("left 6");
  await expect(board.getByRole("status")).toContainText("Somebody else had changed the same record");
  await expect(page.getByRole("button", { name: "Begin", exact: true })).toHaveCount(0);
});

test("Storage: from an id to its place, with the keyboard", async ({ page }) => {
  await page.goto("/labs/storage-explorer/from-an-id-to-its-place");
  const show = page.getByRole("button", { name: "Show the recorded answer" });
  await expect(show).toBeEnabled();
  await show.click();
  await expect(page.getByRole("region", { name: "Files of the database" })).toContainText("Note_0.1.65536");
  const opened = page.getByRole("region", { name: "Page 0 of Note_0" });
  await expect(opened).toContainText("body: The dark one");
  await step(page, /Delete it/).focus();
  await page.keyboard.press("Enter");
  await show.focus();
  await page.keyboard.press("Enter");
  await expect(opened).toContainText("Free. A new record can take this place.");
});

test("Storage: a power failure is a simulation, and not a killed process", async ({ page }) => {
  await page.goto("/labs/storage-explorer");
  const power = page.getByRole("region", { name: /If the power fails/ });
  await expect(power).toContainText("No database takes part here.");
  await expect(power.getByRole("status")).toContainText("The change is there after the next start.");
  await expect(power.getByRole("status")).toContainText("The change may be gone");
  await power.getByLabel("arcadedb.txWalFlush").selectOption("1");
  await expect(power.getByRole("status")).not.toContainText("may be gone");
});

test("Indexes: the way to a key", async ({ page }) => {
  await page.goto("/labs/index-visualizer/two-ways-to-keep-keys");
  await step(page, /One key, scattered/).click();
  await page.getByRole("button", { name: "Show the recorded answer" }).click();
  const index = page.getByRole("region", { name: "Index Part[serial]" });
  await expect(index.getByRole("status")).toContainText("straight to one bucket, and it is there");
});

test("Queries: a plan as steps", async ({ page }) => {
  await page.goto("/labs/query-playground/from-step-to-step");
  await page.getByRole("button", { name: "Show the recorded answer" }).click();
  await expect(page.getByText("Reads every Member and keeps what fits")).toBeVisible();
  await page.getByText("The plan as ArcadeDB writes it").click();
  await expect(page.getByRole("group", { name: "Plan" })).toContainText("SCAN WITH FILTER BUCKET");
});

test("Performance: two measurements side by side, and how they were made", async ({ page }) => {
  await page.goto("/labs/performance-playground/does-an-index-pay");
  const show = page.getByRole("button", { name: "Show the recorded numbers" });
  await expect(show).toBeEnabled();
  await show.click();
  const results = page.getByRole("region", { name: "What was measured" });
  await expect(results.getByRole("listitem")).toHaveCount(3);
  await step(page, /With an index/).click();
  await show.click();
  await expect(results.getByRole("listitem")).toHaveCount(6);
  await expect(results).toContainText("on another computer");
  await results.getByText("All numbers, and how they were measured").click();
  await expect(results.getByRole("row")).toHaveCount(7);
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("Cluster: a step, something of one's own, and back", async ({ page }) => {
  await page.goto("/labs/cluster-simulator/the-network-splits");
  await expect(page.getByText("No server runs here.")).toBeVisible();
  const client = page.getByRole("region", { name: "What the client gets" });
  // A later step takes the ones before it along.
  await step(page, /^2\. Write to A/).click();
  await page.getByRole("button", { name: "Write to A", exact: true }).click();
  await expect(client).toContainText("504, nobody knows");
  await expect(client).toContainText("Real servers: 504");
  const own = page.getByRole("group", { name: "Server C" });
  await own.getByRole("button", { name: "Write" }).focus();
  await page.keyboard.press("Enter");
  await expect(client).toContainText("200, stored");
  await expect(client).not.toContainText("Real servers");
  await page.getByLabel("How your own reads ask").selectOption("linearizable");
  await page.getByRole("group", { name: "Server A" }).getByRole("button", { name: "Read" }).click();
  await expect(client).toContainText("503, not sure enough");
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(client).toHaveCount(0);
});
