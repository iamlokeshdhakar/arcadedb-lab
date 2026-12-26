import type { Metadata } from "next";

/** The address of the online site. Canonical links, the sitemap and link previews all use it. */
export const siteUrl = "https://arcadedblab.lokeshdhakar.in";
export const siteName = "ArcadeDB Lab";
export const siteDescription =
  "Learn how ArcadeDB works, from the first query to the storage engine and the source code. Short lessons with sources, interactive labs and a map of the architecture.";

const previewImage = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "ArcadeDB Lab. Learn a database from the inside.",
};

export const absolute = (path: string) => new URL(path, siteUrl).href;

/** Search results show about this much of a description. It ends at a word. */
export function shorten(text: string, most = 160): string {
  if (text.length <= most) return text;
  const cut = text.slice(0, most - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,.;:]+$/, "")}…`;
}

interface PageInfo {
  /** Without the name of the site, which the layout adds. */
  title: string;
  description: string;
  path: string;
  article?: boolean;
}

/** What a search engine and a link preview need to know about one page. */
export function pageMetadata({ title, description, path, article = false }: PageInfo): Metadata {
  const about = shorten(description);
  return {
    title,
    description: about,
    alternates: { canonical: path },
    openGraph: {
      type: article ? "article" : "website",
      siteName,
      locale: "en",
      url: path,
      title,
      description: about,
      images: [previewImage],
    },
    twitter: { card: "summary_large_image", title, description: about, images: [previewImage] },
  };
}
