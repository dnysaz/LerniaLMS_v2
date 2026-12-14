import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { StorageService } from "./storage.service.js";

const actor: AuthenticatedUser = {
  id: "user-1",
  email: "admin@example.com",
  name: "Admin",
  role: "ADMIN",
  schoolId: "school-a",
  schoolName: "School A",
  avatarUrl: null,
  classId: null,
};

function createService() {
  const config: Record<string, string> = {
    R2_ENDPOINT: "https://example.invalid",
    R2_ACCESS_KEY_ID: "key",
    R2_SECRET_ACCESS_KEY: "secret",
    R2_BUCKET_NAME: "bucket",
  };
  const service = new StorageService({
    get: (key: string) => config[key],
  } as never);
  const send = vi.fn().mockResolvedValue({});
  (service as unknown as { client: { send: typeof send } }).client = { send };
  return { service, send };
}

function dataUrl(mime: string, buffer: Buffer): string {
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00,
]);
const PDF_BYTES = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n", "utf8");

describe("StorageService data URL uploads", () => {
  it("stores an image whose bytes match the declared type", async () => {
    const { service, send } = createService();

    const result = await service.uploadImageDataUrl(
      dataUrl("image/png", PNG_BYTES),
      "avatar",
      actor,
    );

    expect(result.contentType).toBe("image/png");
    expect(result.key).toMatch(/^avatar\/school-a\/\d+-[a-z0-9]{8}\.png$/);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("rejects an image whose bytes do not match the declared type", async () => {
    const { service, send } = createService();

    await expect(
      service.uploadImageDataUrl(dataUrl("image/jpeg", PNG_BYTES), "avatar", actor),
    ).rejects.toThrow("Image content does not match the declared type");
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects non-image bytes declared as an image", async () => {
    const { service, send } = createService();

    await expect(
      service.uploadImageDataUrl(
        dataUrl("image/png", Buffer.from("<svg>not a png</svg>")),
        "avatar",
        actor,
      ),
    ).rejects.toThrow("Image content does not match the declared type");
    expect(send).not.toHaveBeenCalled();
  });

  it("stores a PDF whose bytes start with %PDF-", async () => {
    const { service, send } = createService();

    const result = await service.uploadDocumentDataUrl(
      dataUrl("application/pdf", PDF_BYTES),
      "syllabus",
      actor,
    );

    expect(result.contentType).toBe("application/pdf");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("rejects a data URL that claims to be a PDF but is not", async () => {
    const { service, send } = createService();

    await expect(
      service.uploadDocumentDataUrl(
        dataUrl("application/pdf", Buffer.from("plain text")),
        "syllabus",
        actor,
      ),
    ).rejects.toThrow("Document content does not match the declared type");
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects a legacy data-URL PDF above the JSON body-parser limit", async () => {
    const { service, send } = createService();
    const oversized = Buffer.concat([
      PDF_BYTES,
      Buffer.alloc(750_000),
    ]);

    await expect(
      service.uploadDocumentDataUrl(
        dataUrl("application/pdf", oversized),
        "syllabus",
        actor,
      ),
    ).rejects.toThrow(/too large for this endpoint/);
    expect(send).not.toHaveBeenCalled();
  });
});

const teacher: AuthenticatedUser = { ...actor, role: "TEACHER" };

describe("StorageService PDF body uploads", () => {
  it("stores a teacher PDF in the lessons folder", async () => {
    const { service, send } = createService();

    const result = await service.uploadDocumentFile(
      PDF_BYTES,
      "lessons",
      teacher,
    );

    expect(result.key).toMatch(/^documents\/school-a\/lessons\/\d+-[a-z0-9]{8}\.pdf$/);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("lets only school admins write the syllabus PDF", async () => {
    const { service, send } = createService();

    await expect(
      service.uploadDocumentFile(PDF_BYTES, "syllabus", teacher),
    ).rejects.toThrow("Only school admins can upload the syllabus PDF");
    expect(send).not.toHaveBeenCalled();

    const admin = await service.uploadDocumentFile(PDF_BYTES, "syllabus", actor);
    expect(admin.key).toMatch(/^documents\/school-a\/syllabus\//);
  });

  it("rejects bytes that are not a PDF", async () => {
    const { service, send } = createService();

    await expect(
      service.uploadDocumentFile(Buffer.from("plain text"), "lessons", teacher),
    ).rejects.toThrow("Only PDF files are supported");
    expect(send).not.toHaveBeenCalled();
  });

  it("keeps students out of teaching folders", async () => {
    const { service, send } = createService();
    const student: AuthenticatedUser = { ...actor, role: "STUDENT" };

    await expect(
      service.uploadDocumentFile(PDF_BYTES, "lessons", student),
    ).rejects.toThrow(
      "Students can only upload files to an assignment submission",
    );
    expect(send).not.toHaveBeenCalled();

    const own = await service.uploadDocumentFile(PDF_BYTES, "submissions", student);
    expect(own.key).toMatch(/^documents\/school-a\/submissions\//);
  });
});

describe("StorageService presigned verification", () => {
  it("rejects and deletes a stored file above the size limit", async () => {
    const { service, send } = createService();
    send.mockImplementation(async (command: { constructor: { name: string } }) =>
      command.constructor.name === "HeadObjectCommand"
        ? { ContentLength: 10 * 1024 * 1024 }
        : {},
    );

    await expect(
      service.verifyPresignedUpload(
        "documents/school-a/lessons/1757000000000-abc12345.pdf",
        teacher,
      ),
    ).rejects.toThrow(/5 MB or smaller/);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
