import type { MetadataRoute } from "next";

const baseUrl = "https://lernialms.com";

type PageEntry = {
  path: string;
  priority: number;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
};

const pages: PageEntry[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/what-is-lernia", priority: 0.9, changeFrequency: "monthly" },
  { path: "/why-lernia", priority: 0.9, changeFrequency: "monthly" },
  { path: "/price", priority: 0.9, changeFrequency: "weekly" },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" },
  { path: "/custom-pricing", priority: 0.8, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.8, changeFrequency: "monthly" },
  { path: "/roadmap", priority: 0.7, changeFrequency: "monthly" },
  { path: "/documentation", priority: 0.7, changeFrequency: "monthly" },
  { path: "/help", priority: 0.7, changeFrequency: "monthly" },
  { path: "/blog", priority: 0.7, changeFrequency: "weekly" },
  { path: "/community", priority: 0.6, changeFrequency: "monthly" },
  { path: "/partners", priority: 0.6, changeFrequency: "monthly" },
  { path: "/careers", priority: 0.6, changeFrequency: "monthly" },
  { path: "/press", priority: 0.6, changeFrequency: "monthly" },
  { path: "/status", priority: 0.5, changeFrequency: "daily" },
  { path: "/security", priority: 0.5, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.4, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.4, changeFrequency: "yearly" },
  { path: "/cookie-policy", priority: 0.4, changeFrequency: "yearly" },
  { path: "/gdpr", priority: 0.4, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  // Stable last-modified date instead of "now" on every request: search
  // engines trust lastmod more when it only moves on real content changes.
  // Bump this date when substantial public content changes.
  const lastModified = new Date("2026-12-10");

  return pages.map((page) => ({
    url: `${baseUrl}${page.path}`,
    lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
