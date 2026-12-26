import { describe, expect, it } from "vitest";
import { opensAt, showsCountdown, timeLeft } from "@/lib/release";

const start = Date.parse(opensAt);
const site = "arcadedblab.lokeshdhakar.in";

describe("the release", () => {
  it("is at midnight in India", () => {
    expect(new Date(start).toISOString()).toBe("2027-01-14T18:30:00.000Z");
  });
  it("shows the countdown to the public until then, and never after", () => {
    expect(showsCountdown(site, start - 1, "production")).toBe(true);
    expect(showsCountdown(site, start - 1, undefined)).toBe(true);
    expect(showsCountdown(site, start, "production")).toBe(false);
  });
  it("lets the team look at the lab before", () => {
    expect(showsCountdown("localhost:3000", start - 1, undefined)).toBe(false);
    expect(showsCountdown("x.vercel.app", start - 1, "preview")).toBe(false);
  });
  it("counts whole days, hours, minutes and seconds", () => {
    const left = 2 * 86_400_000 + 3 * 3_600_000 + 4 * 60_000 + 5000;
    expect(timeLeft(start - left)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5 });
    expect(timeLeft(start)).toBeNull();
  });
});
