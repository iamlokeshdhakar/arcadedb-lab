import { expect, test } from "./helpers";
import type { SearchEntry } from "../features/search/search";

test("every lesson is written and every lab is open", async ({ request }) => {
  const entries = (await (await request.get("/search-index.json")).json()) as SearchEntry[];
  const lessons = entries.filter((entry) => entry.kind === "Lesson");
  const labs = entries.filter((entry) => entry.kind === "Lab");
  expect(lessons).toHaveLength(125);
  expect(labs).toHaveLength(8);
  expect([...lessons, ...labs].filter((entry) => entry.planned)).toEqual([]);
});

test("the search finds a lesson by its number", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox").fill("4.3");
  await expect(page.getByRole("dialog").getByRole("listitem")).toHaveCount(4);
});

test("every written lesson says what it was verified against", async ({ request }) => {
  const entries = (await (await request.get("/search-index.json")).json()) as SearchEntry[];
  const written = entries.filter((entry) => entry.kind === "Lesson" && !entry.planned);
  expect(written.length).toBeGreaterThanOrEqual(10);
  for (const { href } of written) {
    const html = await (await request.get(href)).text();
    expect(html, href).toContain("Verified against the docs and the source code.");
    expect(html, href).toContain("Sources and further reading");
  }
});
