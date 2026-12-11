import { API_URL } from "./api";

export type PublicPlatformSettings = Record<string, string>;

/** Accepts either a bare array or a paginated `{ items }` payload. */
export function normalizePlatformSettings(payload: unknown): PublicPlatformSettings {
  const items = Array.isArray(payload)
    ? payload
    : ((payload as { items?: unknown[] } | null)?.items ?? []);
  const values: PublicPlatformSettings = {};
  (items as Array<{ key?: string; value?: string }>).forEach((item) => {
    if (item?.key) values[item.key] = item.value ?? "";
  });
  return values;
}

/**
 * Server-side read of the public platform settings (maintenance notice,
 * branding, locale defaults). Cached for a minute so pages do not pay a
 * round-trip on every request.
 */
export async function getPublicPlatformSettings(): Promise<PublicPlatformSettings> {
  try {
    const res = await fetch(`${API_URL}/settings/public`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
    });
    if (!res.ok) return {};
    return normalizePlatformSettings(await res.json());
  } catch {
    return {};
  }
}
