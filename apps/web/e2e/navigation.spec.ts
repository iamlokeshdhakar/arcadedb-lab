import { expect, openSection, test } from "./helpers";

const sections = [
  ["Learn", "/learn", "Start with the basics."],
  ["Labs", "/labs", "Predict it."],
  ["Architecture", "/architecture", "How ArcadeDB is built."],
  ["Source", "/source", "Source-code track."],
  ["Reference", "/reference", "Look it up."],
  ["Home", "/", "arcadedb lab."],
] as const;

test("every section opens by mouse or touch", async ({ page, hasTouch }) => {
  await page.goto("/");
  for (const [name, path, title] of sections) {
    await openSection(page, name, hasTouch ? "tap" : "click");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(title);
    expect(new URL(page.url()).pathname).toBe(path);
  }
});

test("a reader walks from the curriculum to a lesson and on", async ({ page, hasTouch }) => {
  const press = hasTouch ? "tap" : "click";
  await page.goto("/learn");
  const main = page.getByRole("main");
  await main.locator("summary", { hasText: "Graph fundamentals and internals" })[press]();
  await main.getByRole("link", { name: "Go to level 4" })[press]();
  await expect(page).toHaveURL(/\/learn\/graph$/);
  await main.getByRole("link", { name: "How a vertex stores its edges" })[press]();
  await expect(page).toHaveURL(/how-a-vertex-stores-its-edges/);
  await main.getByRole("link", { name: /^Next/ })[press]();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "What a hop costs, and when an analytical view helps.",
  );
  await main.getByRole("link", { name: /^Previous/ })[press]();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "How a vertex stores its edges, and how the lists grow.",
  );
});

test("the last lesson of a level leads into the next level", async ({ page }) => {
  await page.goto("/learn/graph/supernodes-striping-and-deleting-edges");
  await page.getByRole("link", { name: /^Next/ }).click();
  await expect(page).toHaveURL(/\/learn\/sql-and-query-execution\/how-arcadedb-sql-differs/);
});

test("a level's lessons are at hand on a lesson page", async ({ page }) => {
  await page.goto("/learn/graph/regular-and-lightweight-edges");
  await page.locator("summary", { hasText: "Level 4: all 13 lessons" }).click();
  const list = page.getByRole("navigation", { name: "Lessons of this level" });
  await expect(list.locator('[aria-current="page"]')).toContainText("Regular and lightweight edges");
  await list.getByRole("link", { name: /4\.1\.1/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Property graphs.");
});

test("Learn finds lessons by word, number and audience", async ({ page }) => {
  await page.goto("/learn");
  const levels = page.getByRole("main").locator("details");
  const status = page.getByRole("main").getByRole("status").last();
  await expect(levels).toHaveCount(13);

  await page.getByLabel("Find a lesson").fill("supernode");
  await expect(levels).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Supernodes, striping and deleting edges" })).toBeVisible();
  await page.getByLabel("Find a lesson").fill("4.3.");
  await expect(status).toHaveText("4 lessons in 1 level.");
  await page.getByRole("button", { name: "Beginner" }).click();
  await expect(status).toContainText("No lesson fits.");
  await page.getByLabel("Find a lesson").fill("");
  await expect(status).toContainText("34 lessons in");
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(levels).toHaveCount(13);
});

test("every link inside the lab leads somewhere", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "The same pages are served to every window");
  const seen = new Set<string>(["/", "/learn"]);
  const queue = [...seen];
  const broken: string[] = [];
  const visit = async () => {
    for (let path = queue.pop(); path; path = queue.pop()) {
      const response = await request.get(path);
      if (!response.ok()) broken.push(`${path}: ${response.status()}`);
      const html = await response.text();
      const text = html.replace(/<script[\s\S]*?<\/script>/g, "");
      if (/\]\(\/|<LessonLink/.test(text)) broken.push(`${path}: a link shows its Markdown`);
      for (const [, href = ""] of html.matchAll(/<a[^>]*? href="(\/[^"#?]*)/g)) {
        if (!seen.has(href)) {
          seen.add(href);
          queue.push(href);
        }
      }
    }
  };
  while (queue.length > 0) await Promise.all(Array.from({ length: 8 }, visit));
  expect(broken).toEqual([]);
  // 125 lessons, 12 levels, 4 paths, 8 labs, the sections, evidence, the fixture and 3 pictures of Studio.
  expect(seen.size).toBe(125 + 12 + 4 + 8 + 6 + 1 + 1 + 3);
});

test("no other site may frame a page or load something into it", async ({ request }) => {
  for (const path of ["/", "/labs/arcadedb-playground"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
  }
});

test("an address from before still leads somewhere", async ({ page }) => {
  await page.goto("/versions/26.9.1");
  await expect(page).toHaveURL(/\/reference\/evidence$/);
  await page.goto("/learn/fundamentals/versions-and-evidence-on-this-platform?v=26.9.1");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("How to read the evidence");
  await page.goto("/labs/arcadedb-playground/swap-two-values");
  await expect(page).toHaveURL(/\/labs\/arcadedb-playground$/);
});
