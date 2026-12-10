import type { MetadataRoute } from "next";

const baseUrl = "https://lernialms.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Prefix patterns (no trailing slash) so the bare segment paths
        // (e.g. /app itself) are covered too, not just their children.
        disallow: [
          "/app",
          "/teacher",
          "/student",
          "/sys-admin",
          "/api",
          "/login",
          "/register",
          "/verify-email",
          "/forgot-password",
          "/reset-password",
          "/notifications",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
