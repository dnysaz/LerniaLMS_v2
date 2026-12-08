import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  isDocumentKey,
  signDocumentUrl,
  stripDocumentUrlSignature,
  verifyDocumentSignature,
} from "./file-url.js";

const DOCUMENT_URL_ABSOLUTE = "https://api.lernialms.com/v1/storage/files?key=documents%2Fschool-a%2Fcurriculum%2F1757000000000-abc12345.pdf";

describe("document signed URLs", () => {
  const originalSecret = process.env.FILE_URL_SECRET;
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.FILE_URL_SECRET = "test-file-url-secret-with-32-characters";
    process.env.JWT_SECRET = "test-jwt-secret-with-at-least-64-characters-long";
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.FILE_URL_SECRET;
    } else {
      process.env.FILE_URL_SECRET = originalSecret;
    }
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it("treats stored document keys as private", () => {
    expect(isDocumentKey("documents/school-a/curriculum/1757000000000-abc12345.pdf")).toBe(
      true,
    );
    expect(isDocumentKey("curriculum/school-a/1757000000000-abc12345.pdf")).toBe(
      true,
    );
    expect(isDocumentKey("images/school-a/1757000000000-abc12345.png")).toBe(false);
  });

  it("signs storage document URLs with a short-lived HMAC signature", () => {
    const signed = signDocumentUrl(DOCUMENT_URL_ABSOLUTE);

    expect(signed).toBeTruthy();
    expect(signed).toContain("expires=");
    expect(signed).toContain("sig=");
    const parsed = new URL(signed as string);
    expect(parsed.searchParams.get("key")).toContain("documents/");
    expect(parsed.searchParams.get("expires")).toBeTruthy();
    expect(parsed.searchParams.get("sig")).toBeTruthy();
  });

  it("strips signatures before a signed URL is persisted", () => {
    const signed = signDocumentUrl(DOCUMENT_URL_ABSOLUTE);
    const stripped = stripDocumentUrlSignature(signed as string);

    expect(stripped).toBe(DOCUMENT_URL_ABSOLUTE);
  });

  it("keeps external and image URLs untouched", () => {
    expect(signDocumentUrl("https://example.com/curriculum.pdf")).toBe(
      "https://example.com/curriculum.pdf",
    );
    expect(signDocumentUrl("https://cdn.example.com/images/school-a/abc.png")).toBe(
      "https://cdn.example.com/images/school-a/abc.png",
    );
    expect(
      stripDocumentUrlSignature(
        "https://cdn.example.com/images/school-a/abc.png?expires=1&sig=2",
      ),
    ).toBe("https://cdn.example.com/images/school-a/abc.png?expires=1&sig=2");
  });

  it("accepts a valid signature and rejects expired or tampered ones", () => {
    const signed = signDocumentUrl(DOCUMENT_URL_ABSOLUTE);
    const parsed = new URL(signed as string);
    const key = parsed.searchParams.get("key") as string;
    const expires = parsed.searchParams.get("expires") as string;
    const sig = parsed.searchParams.get("sig") as string;

    expect(verifyDocumentSignature(key, expires, sig)).toBe(true);
    expect(verifyDocumentSignature(key, expires, "tampered")).toBe(false);
    expect(verifyDocumentSignature(key, "0", sig)).toBe(false);
    expect(verifyDocumentSignature(key, expires, undefined)).toBe(false);
  });

  it("does not require a signature for public image keys", () => {
    expect(verifyDocumentSignature("images/school-a/abc.png", undefined, undefined)).toBe(true);
  });
});
