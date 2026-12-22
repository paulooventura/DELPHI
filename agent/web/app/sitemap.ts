import type { MetadataRoute } from "next";

/** Only the public front doors. The rules, terms and templates stay out of search while they are drafts. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://delphi.pauloventura.org";
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/agon`, changeFrequency: "weekly", priority: 0.9 },
  ];
}
