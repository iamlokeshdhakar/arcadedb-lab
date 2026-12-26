import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { opensAt } from "@/lib/release";
import { proxy } from "@/proxy";

const site = "https://arcadedblab.lokeshdhakar.in";
const ask = (path: string) =>
  proxy(new NextRequest(`${site}${path}`, { headers: { host: new URL(site).host } }));

describe("the way into the lab", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("leads to the countdown before the release, and never in a circle", () => {
    vi.setSystemTime(Date.parse(opensAt) - 1000);
    expect(ask("/").headers.get("x-middleware-rewrite")).toBe(`${site}/launch`);
    expect(ask("/launch").headers.get("x-middleware-next")).toBe("1");
    expect(ask("/learn?a=b").headers.get("location")).toBe(`${site}/`);
  });
  it("leads to the lab from the release on", () => {
    vi.setSystemTime(Date.parse(opensAt));
    expect(ask("/").headers.get("x-middleware-next")).toBe("1");
    expect(ask("/learn").headers.get("x-middleware-next")).toBe("1");
    expect(ask("/launch").headers.get("location")).toBe(`${site}/`);
  });
});
