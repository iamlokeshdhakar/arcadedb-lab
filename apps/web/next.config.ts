import { resolve } from "node:path";
import type { NextConfig } from "next";

/** Scenarios that are gone. Their addresses lead to the lab. */
const goneScenarios = {
  "arcadedb-playground": ["swap-two-values"],
  "query-playground": ["a-query-one-version-refuses"],
  "graph-visualizer": ["a-very-busy-vertex", "a-growing-edge-list"],
  "index-visualizer": ["pages-that-pile-up"],
  "storage-explorer": ["a-page-that-came-too-late", "a-record-larger-than-its-page"],
  "transaction-simulator": ["neighbours-on-one-page", "a-pause-that-is-too-long"],
};

/** Everything a page needs comes from the app itself, so nothing else may load, and no other site may frame it. */
const headers = [
  {
    key: "Content-Security-Policy",
    // Next.js writes its data into inline scripts, and React sets styles on elements.
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  transpilePackages: ["@lab/content-schema", "@lab/lab-schema"],
  turbopack: { root: resolve(import.meta.dirname, "../..") },
  distDir: process.env.LAB_DIST_DIR ?? ".next",
  poweredByHeader: false,
  // React needs eval() in development, so the headers belong to the finished build only.
  headers: () =>
    Promise.resolve(process.env.NODE_ENV === "production" ? [{ source: "/:path*", headers }] : []),
  /** Addresses that people may have saved, from pages that are gone or have another name. */
  redirects: () =>
    Promise.resolve([
      { source: "/versions/:version*", destination: "/reference/evidence", permanent: true },
      {
        source: "/learn/fundamentals/versions-and-evidence-on-this-platform",
        destination: "/learn/fundamentals/how-to-read-the-evidence",
        permanent: true,
      },
      {
        source: "/learn/production/upgrade-from-26-9-1-to-26-12-1-file-formats-included",
        destination: "/learn/production/upgrade-arcadedb-safely",
        permanent: true,
      },
      {
        source: "/labs/storage-explorer/from-an-id-to-its-bytes",
        destination: "/labs/storage-explorer/from-an-id-to-its-place",
        permanent: true,
      },
      ...Object.entries(goneScenarios).map(([lab, scenarios]) => ({
        source: `/labs/${lab}/:scenario(${scenarios.join("|")})`,
        destination: `/labs/${lab}`,
        permanent: true,
      })),
    ]),
  // Next.js would otherwise write an AGENTS.md into the app on every start.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
