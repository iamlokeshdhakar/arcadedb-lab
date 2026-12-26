import { test as base, type BrowserContext, type Page } from "@playwright/test";

export const fixture = "/dev/template-check";
export const planned = "/learn/graph/how-a-vertex-stores-its-edges-and-how-the-lists-grow";

/** Lessons with a text. The last three have pictures, commands and an example that was not run. */
export const written = [
  "/learn/fundamentals/relational-document-graph-and-key-value-models",
  "/learn/fundamentals/a-tour-of-studio",
  "/learn/fundamentals/connect-over-http",
  "/learn/fundamentals/install-and-run-arcadedb-locally",
];

/** One page of every kind. */
export const pages = [
  "/",
  "/learn",
  "/learn/graph",
  "/learn/paths/operations",
  planned,
  fixture,
  ...written,
  "/architecture",
  "/architecture?view=storage&part=wal",
  "/architecture?flow=write&step=2",
  "/labs",
  "/labs/performance-playground",
  "/labs/cluster-simulator",
  "/labs/arcadedb-playground",
  "/labs/graph-visualizer",
  "/labs/query-playground/one-question-two-languages",
  "/labs/transaction-simulator",
  "/labs/storage-explorer",
  "/labs/index-visualizer",
  "/source",
  "/source/map-of-the-repository-and-how-a-database-opens",
  "/reference",
  "/reference/evidence",
  "/reference/statements",
  "/no-such-page",
];

/** From 900 px the sections stand in the bar. Below, a menu holds them. */
export const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 900;

/** A key pressed before the page's scripts have started would be lost, for a test and not for a reader. */
async function scriptsStarted(page: Page) {
  await page.waitForFunction(() =>
    Object.keys(document.querySelector("header button") ?? {}).some((key) => key.startsWith("__reactProps")),
  );
}

/** Every test also fails on an error in the browser console, and starts on a page that is ready. */
export const test = base.extend<{ quietConsole: undefined }>({
  quietConsole: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("console", (message) => {
        // A missing page and a missing lab runner are reported by the browser itself.
        if (message.type() === "error" && !/404|503/.test(message.text())) errors.push(message.text());
      });
      const open = page.goto.bind(page);
      page.goto = async (...address) => {
        const response = await open(...address);
        await scriptsStarted(page);
        return response;
      };
      await use(undefined);
      base.expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect } from "@playwright/test";

/** Chooses how written lessons open, before the page loads. */
export async function readAs(target: Page | BrowserContext, reading: "steps" | "page") {
  await target.addInitScript((value) => localStorage.setItem("arcadedb-lab.reading", value), reading);
}

/** Opens a section the way the window offers it: the bar, or the menu below 900 px. */
export async function openSection(page: Page, name: string, how: "click" | "tap" = "click") {
  if (isWide(page) && name === "Home") {
    await page.getByRole("banner").getByRole("link", { name: "ArcadeDB Lab, home" })[how]();
    return;
  }
  if (!isWide(page)) await page.getByRole("button", { name: "Menu", exact: true })[how]();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name })[how]();
}
