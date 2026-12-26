import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { ReaderSetup } from "@/features/reader/ReaderSetup";
import { brand } from "@/lib/brand";
import { siteName, siteUrl } from "@/lib/site";
import "@/styles/tokens.css";
import "@/styles/product.css";
import "@/styles/base.css";

// Served with the app, so a reader's browser contacts no font host. Licences are in fonts/.
const manrope = localFont({
  src: "../fonts/manrope-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-manrope",
});
const dmSans = localFont({
  src: "../fonts/dm-sans-latin-wght-normal.woff2",
  weight: "100 1000",
  variable: "--font-dm-sans",
});
const dmMono = localFont({
  src: "../fonts/dm-mono-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-dm-mono",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: siteName,
  title: { default: siteName, template: `%s · ${siteName}` },
};

export const viewport: Viewport = { themeColor: brand.cream };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${dmSans.variable} ${dmMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <ReaderSetup />
      </head>
      <body>
        {children}
        {/* Counts visits on Vercel only. Vercel sets VERCEL during a build, a local build has no such script. */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
