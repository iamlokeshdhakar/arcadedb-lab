import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brand } from "@/lib/brand";
import { library } from "@/lib/content";

export const alt = "ArcadeDB Lab. Learn a database from the inside.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

/** The picture that a chat or a social site shows beside a link. Made once, during the build. */
export default async function PreviewImage() {
  const { order, labs } = library();
  const font = await readFile(join(process.cwd(), "fonts/manrope-latin-700.ttf"));
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: 72,
        background: brand.aubergine,
        color: brand.cream,
        fontFamily: "Manrope",
      }}
    >
      <div style={{ display: "flex", fontSize: 34, color: brand.soft }}>Learn a database from the inside</div>
      <div style={{ display: "flex", fontSize: 172, letterSpacing: "-0.075em" }}>
        arcadedb lab<span style={{ color: brand.violet }}>.</span>
      </div>
      <div style={{ display: "flex", fontSize: 34, color: brand.soft }}>
        {`${order.length} lessons, ${labs.length} labs and a map of the architecture`}
      </div>
    </div>,
    { ...size, fonts: [{ name: "Manrope", data: font, weight: 700, style: "normal" }] },
  );
}
