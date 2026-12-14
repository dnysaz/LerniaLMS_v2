import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import {
  validateFileType,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_DOCUMENT_TYPES,
} from "../../common/utils/file-validation.js";
import { isDocumentKey } from "../../common/utils/file-url.js";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
// Legacy data-URL document uploads are capped by the 1 MB JSON body parser
// (see main.ts): 1,000,000 base64 chars decode to at most ~750 KB. Large PDFs
// must use the presigned PUT flow, which does not buffer the body in the API.
const MAX_DOCUMENT_DATA_URL_BYTES = 750_000;

const MIME_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const PDF_MIME = "application/pdf";

/** The school syllabus PDF is written by school admins only. */
function assertSyllabusAdmin(actor: AuthenticatedUser): void {
  if (actor.role !== "ADMIN" && actor.role !== "SUPERADMIN") {
    throw new ForbiddenException(
      "Only school admins can upload the syllabus PDF",
    );
  }
}

/** Students may only attach files to their own assignment submission. */
const STUDENT_DOCUMENT_FOLDERS = new Set([
  "submissions",
  "submissions-attachments",
]);

function assertDocumentFolderAllowed(
  actor: AuthenticatedUser,
  folder: string | undefined,
): void {
  if (actor.role !== "STUDENT") return;
  const requested = (folder ?? "").toLowerCase();
  if (!STUDENT_DOCUMENT_FOLDERS.has(requested)) {
    throw new ForbiddenException(
      "Students can only upload files to an assignment submission",
    );
  }
}

export type StoredImage = {
  key: string;
  size: number;
  contentType: string;
};

export type PresignedUpload = {
  key: string;
  uploadUrl: string;
  url: string;
  contentType: string;
  expiresIn: number;
};

export type PresignUploadInput = {
  contentType: string;
  folder?: string;
  size: number;
};

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client | null;
  private readonly bucket: string | null;
  private readonly publicBaseUrl: string | null;

  constructor(private readonly config: ConfigService) {
    const endpoint =
      this.config.get<string>("R2_ENDPOINT") ||
      this.config.get<string>("S3_API") ||
      (this.config.get<string>("R2_ACCOUNT_ID") ||
      this.config.get<string>("ACCOUNT_ID")
        ? `https://${
            this.config.get<string>("R2_ACCOUNT_ID") ||
            this.config.get<string>("ACCOUNT_ID")
          }.r2.cloudflarestorage.com`
        : undefined);
    const accessKeyId =
      this.config.get<string>("R2_ACCESS_KEY_ID") ||
      this.config.get<string>("ACCESS_KEY_ID");
    const secretAccessKey =
      this.config.get<string>("R2_SECRET_ACCESS_KEY") ||
      this.config.get<string>("SECRET_ACCESS_KEY");
    const bucket =
      this.config.get<string>("R2_BUCKET_NAME") ||
      this.config.get<string>("BUCKET_NAME");

    this.publicBaseUrl =
      this.config.get<string>("R2_PUBLIC_URL")?.replace(/\/$/, "") || null;
    this.bucket = bucket || null;

    if (endpoint && accessKeyId && secretAccessKey) {
      this.client = new S3Client({
        region: "auto",
        endpoint,
        forcePathStyle: true,
        credentials: { accessKeyId, secretAccessKey },
      });
    } else {
      this.client = null;
      this.logger.warn(
        "Object storage is not configured (set S3_API/ACCESS_KEY_ID/SECRET_ACCESS_KEY/BUCKET_NAME).",
      );
    }
  }

  isConfigured(): boolean {
    return Boolean(this.client && this.bucket);
  }

  publicUrl(key: string): string | null {
    return this.publicBaseUrl
      ? `${this.publicBaseUrl}/${key}`
      : null;
  }

  /**
   * Creates a short-lived presigned PUT so the browser uploads large files
   * (PDFs) straight to object storage instead of buffering them in the API.
   * Content-Type and Content-Length are signed, so the stored object must match
   * the declared type and size.
   */
  async presignUpload(
    input: PresignUploadInput,
    actor: AuthenticatedUser,
  ): Promise<PresignedUpload> {
    const isPdf = input.contentType === PDF_MIME;
    const extension = isPdf ? "pdf" : MIME_EXTENSIONS[input.contentType];

    // Every signed-in role may upload PDF documents, except the school
    // syllabus: only school admins own that document.
    if (this.isSyllabusFolder(input.folder)) {
      assertSyllabusAdmin(actor);
    }
    if (isPdf) {
      assertDocumentFolderAllowed(actor, input.folder);
    }

    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException(
        "File storage is not configured on the server.",
      );
    }

    if (!extension) {
      throw new BadRequestException(
        "Only PNG, JPG, WebP, GIF or PDF files are supported",
      );
    }

    const maxBytes = isPdf ? MAX_DOCUMENT_BYTES : MAX_IMAGE_BYTES;
    if (!Number.isInteger(input.size) || input.size <= 0) {
      throw new BadRequestException("File size is required");
    }
    if (input.size > maxBytes) {
      throw new BadRequestException(
        `File must be ${Math.round(maxBytes / (1024 * 1024))} MB or smaller`,
      );
    }

    // Keep folders predictable and tenant-scoped; ignore arbitrary client paths.
    const allowedFolders = new Set([
      "misc",
      "avatars",
      "branding",
      "syllabus",
      "assignments",
      "submissions",
      "submissions-attachments",
      "lessons",
      "classes",
      "announcements",
      "board",
    ]);
    const requestedFolder =
      input.folder && /^[a-z0-9-]{1,32}$/i.test(input.folder)
        ? input.folder.toLowerCase()
        : "misc";
    const folder = allowedFolders.has(requestedFolder) ? requestedFolder : "misc";
    const category = isPdf ? "documents" : "images";
    const owner = actor.schoolId || actor.id;
    const key = `${category}/${owner}/${folder}/${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;

    const uploadUrl = await getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: input.contentType,
        ContentLength: input.size,
      }),
      { expiresIn: 10 * 60 },
    );

    return {
      key,
      uploadUrl,
      url: this.publicUrl(key) ?? "",
      contentType: input.contentType,
      expiresIn: 10 * 60,
    };
  }

  /**
   * Verifies a file that was PUT to a presigned URL. The browser uploads
   * directly to object storage, so this is where we check the real magic
   * bytes instead of trusting the declared Content-Type.
   */
  async verifyPresignedUpload(
    key: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException(
        "File storage is not configured on the server.",
      );
    }

    const owner = actor.schoolId || actor.id;
    const allowedPrefixes = [`images/${owner}/`, `documents/${owner}/`];
    if (!allowedPrefixes.some((prefix) => key.startsWith(prefix))) {
      throw new BadRequestException("Invalid upload key");
    }

    // The presigned PUT signs a declared size, but the bucket does not enforce
    // it. Read the stored size before trusting the upload, and drop anything
    // that is empty or larger than the limit for its type.
    const isPdfKey = key.toLowerCase().endsWith(".pdf");
    const maxBytes = isPdfKey ? MAX_DOCUMENT_BYTES : MAX_IMAGE_BYTES;
    const head = await this.client
      .send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }))
      .catch((error: { name?: string; $metadata?: { httpStatusCode?: number } }) => {
        if (
          error.name === "NotFound" ||
          error.name === "NoSuchKey" ||
          error.$metadata?.httpStatusCode === 404
        ) {
          throw new BadRequestException("Uploaded file not found");
        }
        throw error;
      });

    const storedSize = head.ContentLength ?? 0;
    if (storedSize <= 0 || storedSize > maxBytes) {
      await this.client
        .send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
        .catch((error) => {
          this.logger.warn(
            `Failed to delete rejected upload ${key}: ${String(error)}`,
          );
        });
      throw new BadRequestException(
        `Uploaded file must be larger than 0 bytes and ${Math.round(maxBytes / (1024 * 1024))} MB or smaller`,
      );
    }

    const result = await this.client
      .send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Range: "bytes=0-15",
        }),
      )
      .catch((error: { name?: string; $metadata?: { httpStatusCode?: number } }) => {
        if (
          error.name === "NoSuchKey" ||
          error.$metadata?.httpStatusCode === 404
        ) {
          throw new BadRequestException("Uploaded file not found");
        }
        throw error;
      });

    if (!result.Body) {
      throw new BadRequestException("Uploaded file not found");
    }

    const bytes = await result.Body.transformToByteArray();
    const buffer = Buffer.from(bytes);
    const allowedTypes = isPdfKey
      ? ALLOWED_DOCUMENT_TYPES
      : ALLOWED_IMAGE_TYPES;
    const { isValid } = validateFileType(buffer, allowedTypes);

    if (!isValid) {
      // Best-effort cleanup so an invalid object does not linger in the bucket.
      await this.client
        .send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
        .catch((error) => {
          this.logger.warn(
            `Failed to delete rejected upload ${key}: ${String(error)}`,
          );
        });
      throw new BadRequestException(
        "Uploaded file content does not match its declared type",
      );
    }
  }

  /**
   * Stores a PDF that was uploaded through the API itself. Browsers block the
   * direct presigned PUT when the bucket has no CORS rule, so this route keeps
   * uploads working from any device. The bytes are checked, not trusted.
   */
  async uploadDocumentFile(
    buffer: Buffer,
    folder: string | undefined,
    actor: AuthenticatedUser,
  ): Promise<StoredImage> {
    if (this.isSyllabusFolder(folder)) {
      assertSyllabusAdmin(actor);
    }
    assertDocumentFolderAllowed(actor, folder);

    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException(
        "File storage is not configured on the server.",
      );
    }

    if (buffer.length === 0) {
      throw new BadRequestException("The PDF file is empty");
    }
    if (buffer.length > MAX_DOCUMENT_BYTES) {
      throw new BadRequestException("PDF must be 5 MB or smaller");
    }

    const detected = validateFileType(buffer, ALLOWED_DOCUMENT_TYPES);
    if (!detected.isValid) {
      throw new BadRequestException("Only PDF files are supported");
    }

    const safeFolder =
      folder && /^[a-z0-9-]{1,32}$/i.test(folder)
        ? folder.toLowerCase()
        : "misc";
    const owner = actor.schoolId || actor.id;
    const key = `documents/${owner}/${safeFolder}/${Date.now()}-${randomUUID().slice(0, 8)}.pdf`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: PDF_MIME,
        CacheControl: "private, no-store",
      }),
    );

    return { key, size: buffer.length, contentType: PDF_MIME };
  }

  private isSyllabusFolder(folder: string | undefined): boolean {
    return (folder ?? "").toLowerCase() === "syllabus";
  }

  async uploadImageDataUrl(
    dataUrl: string,
    folder: string,
    actor: AuthenticatedUser,
  ): Promise<StoredImage> {
    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException(
        "Image storage is not configured on the server.",
      );
    }

    const match = /^data:([a-zA-Z0-9/+.-]+);base64,([\s\S]+)$/.exec(dataUrl);
    if (!match) {
      throw new BadRequestException("Image must be a base64 data URL");
    }

    const contentType = match[1].toLowerCase();
    const extension = MIME_EXTENSIONS[contentType];
    if (!extension) {
      throw new BadRequestException(
        "Only PNG, JPG, WebP or GIF images are supported",
      );
    }

    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length === 0) {
      throw new BadRequestException("Image is empty");
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
      throw new BadRequestException("Image must be 5 MB or smaller");
    }

    // Never trust the data URL's MIME alone: confirm the bytes are really the
    // declared image type so a PDF/script cannot be stored as `image/png`.
    const detected = validateFileType(buffer, ALLOWED_IMAGE_TYPES);
    if (!detected.isValid || detected.mime !== contentType) {
      throw new BadRequestException(
        "Image content does not match the declared type",
      );
    }

    const safeFolder = /^[a-z0-9-]+$/i.test(folder) ? folder : "misc";
    const owner = actor.schoolId || actor.id;
    const key = `${safeFolder}/${owner}/${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    return { key, size: buffer.length, contentType };
  }

  async uploadDocumentDataUrl(
    dataUrl: string,
    folder: string,
    actor: AuthenticatedUser,
  ): Promise<StoredImage> {
    if (this.isSyllabusFolder(folder)) {
      assertSyllabusAdmin(actor);
    }
    assertDocumentFolderAllowed(actor, folder);

    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException(
        "Document storage is not configured on the server.",
      );
    }

    const match = /^data:application\/pdf;base64,([\s\S]+)$/.exec(dataUrl);
    if (!match) {
      throw new BadRequestException("Document must be a PDF data URL");
    }

    const buffer = Buffer.from(match[1], "base64");
    if (buffer.length === 0) {
      throw new BadRequestException("Document is empty");
    }
    if (buffer.length > MAX_DOCUMENT_DATA_URL_BYTES) {
      throw new BadRequestException(
        "PDF is too large for this endpoint (max ~750 KB); use the presigned upload for files up to 5 MB",
      );
    }

    // The prefix can claim `application/pdf`; require the actual `%PDF-` magic
    // bytes before the object is persisted.
    if (!validateFileType(buffer, ALLOWED_DOCUMENT_TYPES).isValid) {
      throw new BadRequestException(
        "Document content does not match the declared type",
      );
    }

    const safeFolder = /^[a-z0-9-]+$/i.test(folder) ? folder : "syllabus";
    const owner = actor.schoolId || actor.id;
    const key = `${safeFolder}/${owner}/${Date.now()}-${randomUUID().slice(0, 8)}.pdf`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: "application/pdf",
        ContentDisposition: "inline",
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    return { key, size: buffer.length, contentType: "application/pdf" };
  }

  async getObject(
    key: string,
  ): Promise<{ body: Buffer; contentType: string }> {
    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException(
        "Image storage is not configured on the server.",
      );
    }

    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );

    if (!result.Body) {
      throw new BadRequestException("File not found");
    }

    const bytes = await result.Body.transformToByteArray();
    const body = Buffer.from(bytes);

    // Documents are only served when the stored bytes actually match the
    // expected format. This enforces the same magic-byte check that the
    // presigned-verify flow performs, so clients cannot publish content that
    // was never validated.
    if (isDocumentKey(key)) {
      const { isValid } = validateFileType(body, ALLOWED_DOCUMENT_TYPES);
      if (!isValid) {
        await this.client
          .send(
            new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
          )
          .catch((error) => {
            this.logger.warn(
              `Failed to delete rejected upload ${key}: ${String(error)}`,
            );
          });
        throw new BadRequestException(
          "Uploaded file content does not match its declared type",
        );
      }
    }

    return {
      body,
      contentType: result.ContentType || "application/octet-stream",
    };
  }
}
