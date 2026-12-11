import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Downloads of stored PDFs are protected with a short-lived HMAC signature.
 * Images (avatars, logos, covers) stay publicly accessible because they are
 * embedded directly in pages, but documents must never be readable from the
 * bare storage key alone.
 */
export const DOCUMENT_URL_TTL_MS = 30 * 60 * 1000;

const RELATIVE_BASE = "http://lernialms.local";

type ParsedStorageUrl = {
  url: URL;
  relative: boolean;
};

function signingSecret(): string {
  const secret = process.env.FILE_URL_SECRET ?? process.env.JWT_SECRET ?? "";
  return secret;
}

function hasSigningSecret(): boolean {
  return signingSecret().length >= 16;
}

/** True for keys that must be treated as private documents. */
export function isDocumentKey(key: string): boolean {
  return key.startsWith("documents/") || key.toLowerCase().endsWith(".pdf");
}

function parseStorageUrl(value: string): ParsedStorageUrl | null {
  try {
    if (value.startsWith("/")) {
      return { url: new URL(value, RELATIVE_BASE), relative: true };
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
      return { url: new URL(value), relative: false };
    }
    return null;
  } catch {
    return null;
  }
}

function serializeStorageUrl(parsed: ParsedStorageUrl): string {
  return parsed.relative
    ? `${parsed.url.pathname}${parsed.url.search}`
    : parsed.url.toString();
}

function signDocumentKey(key: string, expires: number): string {
  return createHmac("sha256", signingSecret())
    .update(`${key}:${expires}`)
    .digest("base64url");
}

/**
 * Adds `expires` + `sig` query parameters to a stored document URL. Other URLs
 * (external links, images) are returned unchanged.
 */
export function signDocumentUrl(
  value: string | null | undefined,
): string | null {
  if (!value) return value ?? null;

  const parsed = parseStorageUrl(value);
  if (!parsed) return value;

  const key = parsed.url.searchParams.get("key");
  if (!key || !isDocumentKey(key)) return value;

  // Fail closed: never mint an unsigned/weakly-signed document URL.
  if (!hasSigningSecret()) {
    throw new Error(
      "FILE_URL_SECRET (or JWT_SECRET) must be configured to sign document URLs",
    );
  }

  const expires = Date.now() + DOCUMENT_URL_TTL_MS;
  parsed.url.searchParams.set("expires", String(expires));
  parsed.url.searchParams.set("sig", signDocumentKey(key, expires));

  return serializeStorageUrl(parsed);
}

/**
 * Removes a previously generated signature before persisting a URL, so a
 * signed link can never be stored in the database and outlive its expiry.
 */
export function stripDocumentUrlSignature(
  value: string | null | undefined,
): string | null {
  if (!value) return value ?? null;

  const parsed = parseStorageUrl(value);
  if (!parsed) return value;

  const key = parsed.url.searchParams.get("key");
  if (!key || !isDocumentKey(key)) return value;
  if (
    !parsed.url.searchParams.has("expires") &&
    !parsed.url.searchParams.has("sig")
  ) {
    return value;
  }

  parsed.url.searchParams.delete("expires");
  parsed.url.searchParams.delete("sig");
  return serializeStorageUrl(parsed);
}

/**
 * Verifies the signature attached to a document request. Non-document keys
 * (public images) always pass, because they are intentionally public.
 */
export function verifyDocumentSignature(
  key: string,
  expires: string | undefined,
  signature: string | undefined,
): boolean {
  if (!isDocumentKey(key)) return true;
  if (!expires || !signature) return false;
  if (!hasSigningSecret()) return false;

  const expiry = Number(expires);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) return false;

  const expected = Buffer.from(signDocumentKey(key, expiry));
  const provided = Buffer.from(signature);

  return (
    expected.length === provided.length && timingSafeEqual(expected, provided)
  );
}
