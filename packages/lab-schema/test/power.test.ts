import { expect, it } from "vitest";
import { fateOf, lostIn, placesOf, type Flush } from "../src/index.ts";

const flushes: Flush[] = [0, 1, 2];

it("a killed process loses nothing that was answered, with every setting", () => {
  for (const flush of flushes) expect(fateOf("kill", flush)).toBe("there");
});

it("a power failure can lose an answered change with 0, and never with 1 or 2", () => {
  expect(flushes.map((flush) => fateOf("power", flush))).toEqual(["unsure", "there", "there"]);
});

it("a power failure takes more than a killed process, and the disk stays in both", () => {
  expect(lostIn("power")).toEqual(expect.arrayContaining(lostIn("kill")));
  expect(lostIn("power").length).toBeGreaterThan(lostIn("kill").length);
  for (const cut of ["kill", "power"] as const) expect(lostIn(cut)).not.toContain("disk");
});

it("the log is always further than the page", () => {
  const order = ["memory", "system", "disk"];
  for (const { page, log } of flushes.map(placesOf))
    expect(order.indexOf(log)).toBeGreaterThan(order.indexOf(page));
});
