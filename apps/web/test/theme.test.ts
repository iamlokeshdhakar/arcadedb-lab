import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReaderSetup } from "@/features/reader/ReaderSetup";
import { readSetting, settings } from "@/features/reader/settings";
import { ThemeChoice, ThemeSwitch } from "@/features/reader/ThemeSwitch";
import { setSetting } from "@/features/reader/useSetting";

const stored = new Map<string, string>();
const dataset: { theme?: string } = {};

beforeEach(() => {
  stored.clear();
  delete dataset.theme;
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", { documentElement: { dataset } });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

/** What the page runs in its head, before anything shows. */
function beforeFirstPaint() {
  const script = /<script>(.*)<\/script>/s.exec(renderToStaticMarkup(createElement(ReaderSetup)))?.[1] ?? "";
  new Function(script)();
}

describe("the theme", () => {
  it("is light for a new reader, and dark after that was chosen", () => {
    beforeFirstPaint();
    expect(dataset.theme).toBe("light");
    setSetting("theme", "dark");
    expect(dataset.theme).toBe("dark");
    delete dataset.theme;
    beforeFirstPaint();
    expect(dataset.theme).toBe("dark");
  });

  it("falls back to light when the stored choice makes no sense", () => {
    stored.set(settings.theme.key, "purple");
    beforeFirstPaint();
    expect(dataset.theme).toBe("light");
    expect(readSetting("theme", "purple")).toBe("light");
  });

  it("holds without storage until the page is closed", () => {
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new Error("No storage");
      },
    });
    setSetting("theme", "dark");
    expect(dataset.theme).toBe("dark");
  });

  it("has a switch that names both sides and says which one is on", () => {
    const html = renderToStaticMarkup(createElement(ThemeSwitch));
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="false"');
    expect(html).toContain('aria-label="Dark theme"');
    for (const word of ["Light", "Dark"]) expect(html).toContain(`>${word}</span>`);
    const menu = renderToStaticMarkup(createElement(ThemeChoice));
    expect(menu.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
});
