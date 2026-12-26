import { expect, pages, readAs, test } from "./helpers";

const widths = [360, 390, 768, 900, 1440];

for (const width of widths) {
  test(`every kind of page fits a window of ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await readAs(page, "page");
    const problems: string[] = [];
    for (const path of pages) {
      await page.goto(path);
      const found = await page.evaluate(() => {
        const title = document.querySelector("h1");
        const small = [...document.querySelectorAll("body *")].filter(
          (element) =>
            element.childNodes.length > 0 &&
            [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()) &&
            element.checkVisibility() &&
            parseFloat(getComputedStyle(element).fontSize) < 12,
        );
        const prose = [...document.querySelectorAll<HTMLElement>("main p, main dd")].filter(
          (element) => element.checkVisibility() && element.clientWidth > 720,
        );
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          title: title ? parseFloat(getComputedStyle(title).fontSize) : 0,
          titles: document.querySelectorAll("h1").length,
          small: small.map((element) => element.outerHTML.slice(0, 80)),
          wide: prose.filter((element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.getBoundingClientRect().width > 760 && element.innerText.length > 100;
          }).length,
        };
      });
      if (found.overflow > 0) problems.push(`${path}: ${found.overflow} px too wide`);
      if (found.titles !== 1) problems.push(`${path}: ${found.titles} page titles`);
      // The name of the lab on Home is the one larger line, held to about half of the reference.
      if (found.title > (path === "/" ? 150 : 64) || found.title < 36)
        problems.push(`${path}: title of ${found.title} px`);
      if (found.small.length > 0) problems.push(`${path}: text under 12 px in ${found.small[0] ?? ""}`);
      if (found.wide > 0) problems.push(`${path}: a paragraph is too wide to read`);
    }
    expect(problems).toEqual([]);

    await page.goto("/learn");
    const menu = page.getByRole("button", { name: "Menu", exact: true });
    await expect(menu).toBeVisible({ visible: width < 900 });
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible({ visible: width >= 900 });
  });
}

test("controls on a phone are at least 44 px high", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await readAs(page, "page");
  const small: string[] = [];
  for (const path of pages) {
    await page.goto(path);
    small.push(
      ...(await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("a, button, select, summary, label:has(input)")]
          .filter(
            (element) => element.checkVisibility() && element.className !== "" && element.tabIndex >= -1,
          )
          // Links inside a sentence follow the line height, which WCAG allows.
          .filter((element) => getComputedStyle(element).display !== "inline")
          .filter((element) => {
            const box = element.getBoundingClientRect();
            return box.width > 1 && box.height < 43.5 && !element.textContent?.includes("Skip to content");
          })
          .map((element) => `${location.pathname}: ${element.outerHTML.slice(0, 90)}`),
      )),
    );
  }
  expect(small).toEqual([]);
});
