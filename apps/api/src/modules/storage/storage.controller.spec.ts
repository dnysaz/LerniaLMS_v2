import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { signDocumentUrl } from "../../common/utils/file-url.js";
import { StorageController } from "./storage.controller.js";

type Headers = Record<string, string>;

function createController() {
  const storage = {
    getObject: async () => ({
      body: Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n", "utf8"),
      contentType: "application/pdf",
    }),
  };
  return new StorageController(storage as never);
}

function response() {
  const headers: Headers = {};
  return {
    headers,
    setHeader: (name: string, value: string) => {
      headers[name.toLowerCase()] = value;
    },
    end: () => undefined,
  };
}

const DOCUMENT_KEY = "documents/school-a/curriculum/1757000000000-abc12345.pdf";
const IMAGE_KEY = "images/school-a/avatar/1757000000000-abc12345.png";

describe("StorageController serveFile disposition", () => {
  const originalSecret = process.env.FILE_URL_SECRET;
  const originalJwt = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.FILE_URL_SECRET = "test-file-url-secret-with-32-characters";
    process.env.JWT_SECRET = "test-jwt-secret-with-at-least-64-characters-long";
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.FILE_URL_SECRET;
    else process.env.FILE_URL_SECRET = originalSecret;
    if (originalJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwt;
  });

  it("serves documents as attachments", async () => {
    const controller = createController();
    const signed = signDocumentUrl(
      `https://api.example/v1/storage/files?key=${encodeURIComponent(DOCUMENT_KEY)}`,
    );
    const url = new URL(signed!);
    const res = response();

    await controller.serveFile(
      DOCUMENT_KEY,
      url.searchParams.get("expires") ?? undefined,
      url.searchParams.get("sig") ?? undefined,
      res as never,
    );

    expect(res.headers["content-disposition"]).toMatch(/^attachment;/);
    expect(res.headers["cache-control"]).toBe("private, no-store");
  });

  it("keeps images inline", async () => {
    const controller = createController();
    const res = response();

    await controller.serveFile(IMAGE_KEY, undefined, undefined, res as never);

    expect(res.headers["content-disposition"]).toMatch(/^inline;/);
  });

  it("rejects a document without a valid signature", async () => {
    const controller = createController();

    await expect(
      controller.serveFile(DOCUMENT_KEY, undefined, undefined, response() as never),
    ).rejects.toThrow("This document link is invalid or has expired.");
  });
});
