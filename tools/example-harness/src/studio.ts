import { join } from "node:path";
import { chromium, type Browser, type Page } from "@playwright/test";
import { port } from "./server.ts";

let browser: Browser | undefined;
let page: Page | undefined;

/** Studio in a browser window. It stays open for the examples that follow. */
export async function openStudio(password: string): Promise<Page> {
  await closeStudio();
  const executablePath = process.env.LAB_CHROMIUM;
  browser = await chromium.launch(
    executablePath ? { executablePath, args: ["--no-sandbox", "--headless=shell"] } : {},
  );
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(15_000);
  await page.goto(`http://localhost:${port}/`);
  await page.getByPlaceholder("Enter your username").fill("root");
  await page.getByPlaceholder("Enter your password").fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.locator(".vertical-tab").first().waitFor();
  return page;
}

export function studio(): Page {
  if (!page) throw new Error("Studio is not open");
  return page;
}

export async function closeStudio() {
  await browser?.close();
  browser = undefined;
  page = undefined;
}

/** Keeps a picture for the lesson, when LAB_SCREENSHOTS=1 asks for new ones. */
export async function picture(name: string, version: string) {
  if (process.env.LAB_SCREENSHOTS !== "1") return;
  const folder = join(import.meta.dirname, "../../../apps/web/public/studio");
  await studio().mouse.move(700, 700);
  await studio().waitForTimeout(600);
  await studio().screenshot({ path: join(folder, `${name}-${version}.png`) });
}
