import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

const MIME_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type StoredImage = {
  key: string;
  size: number;
  contentType: string;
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
    if (buffer.length > MAX_DOCUMENT_BYTES) {
      throw new BadRequestException("PDF must be 5 MB or smaller");
    }

    const safeFolder = /^[a-z0-9-]+$/i.test(folder) ? folder : "curriculum";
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

    return {
      body: Buffer.from(bytes),
      contentType: result.ContentType || "application/octet-stream",
    };
  }
}
