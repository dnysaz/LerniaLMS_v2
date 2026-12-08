export const locales = ["id", "en"] as const;

export type Locale = (typeof locales)[number];

/** Indonesian is the default for every visitor and new account. */
export const defaultLocale: Locale = "id";

/**
 * Mirror of the active locale for SSR. The source of truth stays the account
 * (signed-in users) or `localStorage` (guests); this cookie only lets the
 * server render the right language on the first request.
 */
export const localeCookie = "NEXT_LOCALE";

export const guestLocaleStorageKey = "lernia.locale";

export const localeLabels: Record<
  Locale,
  { label: string; short: string }
> = {
  id: { label: "Indonesia", short: "ID" },
  en: { label: "English", short: "EN" },
};

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" && (locales as readonly string[]).includes(value)
  );
}

export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : defaultLocale;
}
