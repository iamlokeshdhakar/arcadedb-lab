import type { Page } from "@playwright/test";
import { expect, test } from "./helpers";

/** These run without a lab runner, as on a computer without Docker. */
test.skip(Boolean(process.env.LAB_E2E_LIVE), "the live tests have a runner");

const show = (page: Page) => page.getByRole("button", { name: "Show the recorded answer" });

test("without a runner a lab says so and shows the recorded run", async ({ page }) => {
  await page.goto("/labs/arcadedb-playground");
  await expect(page.getByText("You can start right away.")).toBeVisible();
  await page.getByText("How to run it live").click();
  await expect(page.getByText("pnpm labs:setup")).toBeVisible();
  await expect(page.getByText(/^Recorded run, ArcadeDB/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "SQL" })).toHaveAttribute("readonly");
  await show(page).click();
  await expect(page.getByText(/^Recorded/)).toBeVisible();
  await expect(page.getByText(/^Live/)).toHaveCount(0);
});

test("a wrong guess is answered with the right one", async ({ page }) => {
  await page.goto("/labs/arcadedb-playground/a-record-id-returns");
  await page.getByRole("button", { name: "3. Store Mumbai" }).click();
  await page.getByRole("radio", { name: "A new one" }).check();
  await show(page).click();
  await expect(page.getByText("Not what you said: The one that Goa had.")).toBeVisible();
});

test("a lab can be used with the keyboard alone", async ({ page }) => {
  await page.goto("/labs/graph-visualizer/one-step-further");
  await expect(show(page)).toBeEnabled();
  await page.getByRole("button", { name: "2. Two steps" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("radio", { name: "Once" }).focus();
  await page.keyboard.press("Space");
  await page.getByRole("textbox", { name: "SQL" }).focus();
  await page.keyboard.press("Control+Enter");
  await expect(page.getByText("That’s what you said: Once.")).toBeVisible();
  // The picture has a list with the same content.
  await page.getByText("The same as a list").focus();
  await page.keyboard.press("Enter");
  const row = page.getByRole("row", { name: /Dia/ }).filter({ hasText: "Farah" });
  await expect(row.getByRole("cell").last()).toHaveText("2");
  await row.getByRole("button", { name: "Dia" }).focus();
  await page.keyboard.press("Enter");
  await expect(row.getByRole("button", { name: "Dia" })).toHaveAttribute("aria-pressed", "true");
});

test("a request from another site does not reach the runner", async ({ request, baseURL }) => {
  const send = (headers: Record<string, string>, path = "sessions") =>
    request.post(`/api/labs/${path}`, { headers, data: {} }).then((answer) => answer.status());
  const origin = baseURL ?? "";
  // 503 means that it came through and found no runner.
  expect(await send({ origin })).toBe(503);
  expect(await send({})).toBe(403);
  expect(await send({ origin: "http://evil.example" })).toBe(403);
  expect(await send({ origin, "sec-fetch-site": "cross-site" })).toBe(403);
  expect(await send({ origin: "http://evil.example", host: "evil.example" })).toBe(403);
  expect(await send({ origin }, "sessions/../health")).toBe(403);
});
