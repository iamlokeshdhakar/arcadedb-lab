import { globSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { brand } from "@/lib/brand";

const web = resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(resolve(web, file), "utf8");
const files = globSync("{app,components,features,lib,styles}/**/*.{css,ts,tsx}", { cwd: web });

describe("design tokens", () => {
  it("match the supplied design system word for word", () => {
    const supplied = readFileSync(resolve(web, "../../design/lokesh-dhakar-design-system.md"), "utf8");
    const block = /## 3\. Design tokens[\s\S]*?```css\n([\s\S]*?)```/.exec(supplied)?.[1];
    expect(block).toBeDefined();
    expect(read("styles/tokens.css")).toContain(block);
  });

  it("are the only place with raw colors", () => {
    const allowed = /--(white|backdrop):[^;]+;/g;
    // color-mix() may only mix named colors.
    const color = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|color-mix\((?!in srgb, var\(--)/gi;
    const found = files
      .filter((file) => relative("styles/tokens.css", file) !== "" && file !== "lib/brand.ts")
      .flatMap((file) => {
        const text = file.endsWith("product.css") ? read(file).replace(allowed, "") : read(file);
        const code = file.endsWith(".css")
          ? text.replace(/\/\*[\s\S]*?\*\//g, "")
          : text.replace(/href=\{?[`"][^`"]*[`"]/g, "");
        return [...code.matchAll(color)].map((match) => `${file}: ${match[0]}`);
      });
    expect(found).toEqual([]);
  });

  it("have the same values in pictures and files that can’t read them", () => {
    for (const color of Object.values(brand)) expect(read("styles/tokens.css")).toContain(color);
  });

  it("reach components by the names of their roles, so that both themes have them", () => {
    const status = /var\(--(?:ok|warn|error)(?:-bg)?\)/;
    expect(files.filter((file) => !file.startsWith("styles/") && status.test(read(file)))).toEqual([]);
  });

  it("leave the id of the main part to the main part", () => {
    expect(files.filter((file) => /\bid="content"/.test(read(file)))).toEqual([
      "features/shell/AppShell.tsx",
    ]);
  });

  it("hold titles to the sizes of the reference lab, and the name of the lab to half of it", () => {
    const largest = (name: string) =>
      Number(
        new RegExp(`--size-${name}:\\s*clamp\\([^;]*?(\\d+)px\\);`).exec(read("styles/product.css"))?.[1],
      );
    expect(largest("page-title")).toBe(64);
    expect(largest("section-title")).toBe(42);
    expect(largest("home-title")).toBeLessThanOrEqual(150);
    // The billboard sizes of the design system stay out of the product.
    const billboard = /--size-(wordmark|hero|section|heading|card|lead)\)/;
    expect(files.filter((file) => !file.startsWith("styles/") && billboard.test(read(file)))).toEqual([]);
  });

  it("exist for every variable that is used", () => {
    const text = files.map(read).join("\n");
    const defined = new Set([...text.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
    for (const font of ["--font-manrope", "--font-dm-sans", "--font-dm-mono"]) defined.add(font);
    const used = new Set([...text.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]));
    expect([...used].filter((name) => !defined.has(name))).toEqual([]);
  });
});

/** Reads styles/product.css the way a browser would, for one theme and one tone. */
function palette(theme: "light" | "dark", tone?: string) {
  const css = (read("styles/tokens.css") + read("styles/product.css"))
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@media[\s\S]*$/, "");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors = "", body = ""], order) =>
    selectors
      // :is(a, b) stands for one selector with each of them.
      .replace(/(:root\[data-theme="dark"\])\s+:is\(([^)]*)\)/g, (_, root: string, list: string) =>
        list
          .split(",")
          .map((entry) => `${root} ${entry.trim()}`)
          .join(","),
      )
      .split(",")
      .map((selector) => ({ selector: selector.trim(), body, order })),
  );
  const matching = rules.filter(({ selector }) => {
    if (selector.includes("data-theme") && theme !== "dark") return false;
    const wanted = /\[data-tone(?:="(\w+)")?\]/.exec(selector);
    return !wanted || (tone !== undefined && (!wanted[1] || wanted[1] === tone));
  });
  const weight = (selector: string) => (selector.match(/\[|:root/g) ?? []).length;
  matching.sort((one, two) => {
    // What a tone sets on itself wins over what it inherits from the page.
    const own = Number(one.selector.includes("data-tone")) - Number(two.selector.includes("data-tone"));
    return own || weight(one.selector) - weight(two.selector) || one.order - two.order;
  });
  const values = new Map<string, string>();
  for (const { body } of matching)
    for (const [, name = "", value = ""] of body.matchAll(/--([\w-]+):\s*([^;]+);/g))
      values.set(name, value.trim());
  return values;
}

type Rgb = [number, number, number];

function resolveColor(values: Map<string, string>, value: string): Rgb {
  const alias = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
  if (alias) return resolveColor(values, values.get(alias) ?? "");
  const mix = /^color-mix\(in srgb, (var\([^)]+\)) (\d+)%, (var\([^)]+\))\)$/.exec(value);
  if (mix?.[1] && mix[3]) {
    const [one, two, share] = [
      resolveColor(values, mix[1]),
      resolveColor(values, mix[3]),
      Number(mix[2]) / 100,
    ];
    return one.map((channel, at) => channel * share + (two[at] ?? 0) * (1 - share)) as Rgb;
  }
  const hex = value.length === 4 ? value.replace(/[0-9a-f]/gi, "$&$&") : value;
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Not a color: "${value}"`);
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
}

function ratio(values: Map<string, string>, one: string, two: string) {
  const luminance = (name: string) => {
    const [r, g, b] = resolveColor(values, `var(--${name})`).map((part) => {
      const channel = part / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }) as Rgb;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light = 0, dark = 0] = [luminance(one), luminance(two)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const tones = [
  undefined,
  "soft",
  "paper",
  "night",
  "aubergine",
  "cobalt",
  "coral",
  "lilac",
  "mustard",
  "leaf",
  "peach",
  "mist",
];

/** Text needs 4.5:1. Large numbers, lines of fields and marks need 3:1. */
const text = [
  ["text-strong", "surface-page"],
  ["text-strong", "surface-soft"],
  ["text-strong", "surface-pill"],
  ["text-strong", "surface-raised"],
  ["text-body", "surface-page"],
  ["text-body", "surface-soft"],
  ["text-meta", "surface-page"],
  ["action-text", "action"],
  ["action-text", "action-hover"],
  ["chosen-text", "chosen"],
  ["code-text", "surface-code"],
  ["code-keyword", "surface-code"],
  ["code-string", "surface-code"],
  ["code-number", "surface-code"],
  ["code-comment", "surface-code"],
] as const;
const marks = [
  ["rule-field", "surface-page"],
  ["text-number", "surface-page"],
  ["accent", "surface-page"],
  ["action", "surface-page"],
] as const;

describe("contrast", () => {
  describe.each(["light", "dark"] as const)("in the %s theme", (theme) => {
    it.each(tones)("reaches the limits on %s", (tone) => {
      const values = palette(theme, tone);
      const low = [
        ...text.filter(([one, two]) => ratio(values, one, two) < 4.5),
        ...marks.filter(([one, two]) => ratio(values, one, two) < 3),
      ].map(([one, two]) => `${one} on ${two}: ${ratio(values, one, two).toFixed(2)}`);
      expect(low).toEqual([]);
    });
  });
});
