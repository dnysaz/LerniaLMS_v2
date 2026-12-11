import { headers } from "next/headers";

import { API_URL } from "./api";

export type SchoolBrandDisplay = "both" | "logo" | "name";

export type TenantBranding = {
  name: string;
  logoUrl: string | null;
  brandDisplay: SchoolBrandDisplay;
};

function parseBrandDisplay(value: unknown): SchoolBrandDisplay {
  return value === "both" || value === "name" ? value : "logo";
}

/**
 * Branding of the school whose subdomain is serving the request.
 *
 * The middleware puts the subdomain slug on the `x-school-slug` header, so
 * server components (login pages, tenant landing) can render the school's own
 * name and logo before anyone signs in. Returns null on the main domain, where
 * pages keep the LerniaLMS branding.
 */
export async function getTenantBranding(): Promise<TenantBranding | null> {
  let slug: string | null = null;
  try {
    slug = (await headers()).get("x-school-slug");
  } catch {
    return null;
  }
  if (!slug) return null;

  try {
    const res = await fetch(
      `${API_URL}/public/schools/${encodeURIComponent(slug)}`,
      {
        headers: { Accept: "application/json" },
        next: { revalidate: 60 },
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name?: unknown;
      logoUrl?: unknown;
      brandDisplay?: unknown;
    };
    const name = typeof data.name === "string" ? data.name.trim() : "";
    if (!name) return null;
    return {
      name,
      logoUrl: typeof data.logoUrl === "string" ? data.logoUrl.trim() || null : null,
      brandDisplay: parseBrandDisplay(data.brandDisplay),
    };
  } catch {
    return null;
  }
}
