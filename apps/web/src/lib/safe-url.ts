/** Return the URL only when it uses http/https. */
export function safeExternalUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

/** Permit http(s) pages and inline PDF data URLs in an iframe. */
export function safeEmbedUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^data:application\/pdf[;,]/.test(trimmed)) return trimmed;
  return safeExternalUrl(trimmed);
}
