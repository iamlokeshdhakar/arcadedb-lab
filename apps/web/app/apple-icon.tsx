import { ImageResponse } from "next/og";
import { brand } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The mark of icon.svg, as a picture for home screens. */
export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: brand.aubergine }}>
      <svg width="180" height="180" viewBox="0 0 64 64">
        <circle cx="27" cy="33" r="12" fill="none" stroke={brand.cream} strokeWidth="7" />
        <path d="M39 18v30" stroke={brand.cream} strokeWidth="7" />
        <circle cx="51" cy="44.5" r="4" fill={brand.violet} />
      </svg>
    </div>,
    size,
  );
}
