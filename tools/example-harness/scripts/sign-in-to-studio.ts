import type { Script } from "../src/script.ts";
import { openStudio } from "../src/studio.ts";

const script: Script = async ({ password }) => {
  const page = await openStudio(password);
  const names = await page.locator(".vertical-tab:visible").evaluateAll((tabs) =>
    tabs.map((tab) => {
      const title = tab.getAttribute("title") ?? "";
      return title.length > 20 ? "Sponsor" : title;
    }),
  );
  return names.join(", ");
};

export default script;
