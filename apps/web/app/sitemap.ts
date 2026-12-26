import type { MetadataRoute } from "next";
import { sitePages } from "@/features/seo/pages";
import { absolute } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitePages().map(({ path, changed }) => ({
    url: absolute(path),
    ...(changed && { lastModified: changed }),
  }));
}
