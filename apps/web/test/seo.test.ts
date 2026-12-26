import { describe, expect, it } from "vitest";
import { absolute, pageMetadata, shorten, siteUrl } from "@/lib/site";

describe("what search engines read", () => {
  it("uses the address of the site", () => {
    expect(siteUrl).toBe("https://arcadedblab.lokeshdhakar.in");
    expect(absolute("/learn")).toBe("https://arcadedblab.lokeshdhakar.in/learn");
  });
  it("cuts a long description at a word", () => {
    const text = shorten("one two, three four", 12);
    expect(text).toBe("one two…");
    expect(shorten("short")).toBe("short");
  });
  it("gives each page its own address and a picture", () => {
    const { alternates, openGraph } = pageMetadata({ title: "Labs", description: "Try it.", path: "/labs" });
    expect(alternates?.canonical).toBe("/labs");
    expect(openGraph).toMatchObject({ url: "/labs", title: "Labs", images: [{ url: "/opengraph-image" }] });
  });
});
