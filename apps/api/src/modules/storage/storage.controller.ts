import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  NotFoundException,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import {
  isDocumentKey,
  signDocumentUrl,
  verifyDocumentSignature,
} from "../../common/utils/file-url.js";
import { validateFileKey } from "../../common/utils/file-validation.js";
import { UploadDocumentDto } from "./dto/upload-document.dto.js";
import { UploadImageDto } from "./dto/upload-image.dto.js";
import { PresignUploadDto } from "./dto/presign-upload.dto.js";
import { VerifyUploadDto } from "./dto/verify-upload.dto.js";
import { StorageService } from "./storage.service.js";

@ApiTags("storage")
@Controller("storage")
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @Post("presign")
  @ApiBearerAuth()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Roles("ADMIN", "SUPERADMIN", "TEACHER", "STUDENT")
  @ApiOperation({
    summary: "Create a presigned PUT URL for direct file upload",
  })
  @ApiCreatedResponse({ description: "Presigned upload URL" })
  async presignUpload(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: PresignUploadDto,
    @Req() request: Request,
  ) {
    const presigned = await this.storage.presignUpload(dto, actor);
    const origin = `${request.protocol}://${request.get("host")}`;
    const isDocument = isDocumentKey(presigned.key);

    const baseUrl = `${origin}/v1/storage/files?key=${encodeURIComponent(presigned.key)}`;
    const url = isDocument
      ? signDocumentUrl(baseUrl)
      : presigned.url || baseUrl;

    return {
      ...presigned,
      url,
    };
  }

  @Post("verify")
  @ApiBearerAuth()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Roles("ADMIN", "SUPERADMIN", "TEACHER", "STUDENT")
  @ApiOperation({
    summary: "Verify that an uploaded file matches its declared type",
  })
  @ApiCreatedResponse({ description: "Upload content verified" })
  async verifyUpload(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: VerifyUploadDto,
  ) {
    if (!validateFileKey(dto.key)) {
      throw new NotFoundException("Invalid file key");
    }
    await this.storage.verifyPresignedUpload(dto.key, actor);
    return { ok: true };
  }

  @Post("images")
  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Roles("ADMIN", "SUPERADMIN", "TEACHER", "STUDENT")
  @ApiOperation({ summary: "Upload a compressed image to object storage" })
  @ApiCreatedResponse({ description: "Image stored" })
  async uploadImage(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UploadImageDto,
    @Req() request: Request,
  ) {
    const stored = await this.storage.uploadImageDataUrl(
      dto.dataUrl,
      dto.folder || "misc",
      actor,
    );

    const origin = `${request.protocol}://${request.get("host")}`;
    const url =
      this.storage.publicUrl(stored.key) ||
      `${origin}/v1/storage/files?key=${encodeURIComponent(stored.key)}`;

    return { ...stored, url };
  }

  @Post("documents")
  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Roles("ADMIN", "SUPERADMIN", "TEACHER", "STUDENT")
  @ApiOperation({
    summary: "Upload a small PDF via data URL (legacy)",
    description:
      "Legacy endpoint capped by the 1 MB JSON body limit (~750 KB PDF). Use POST /storage/presign for PDFs up to 5 MB.",
    deprecated: true,
  })
  @ApiCreatedResponse({ description: "Document stored" })
  async uploadDocument(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UploadDocumentDto,
    @Req() request: Request,
  ) {
    const stored = await this.storage.uploadDocumentDataUrl(
      dto.dataUrl,
      dto.folder || "syllabus",
      actor,
    );

    const origin = `${request.protocol}://${request.get("host")}`;
    // Documents are always served through the API, never through a public
    // bucket URL, even when R2_PUBLIC_URL is configured.
    const url = signDocumentUrl(
      `${origin}/v1/storage/files?key=${encodeURIComponent(stored.key)}`,
    );

    return { ...stored, url };
  }

  @Post("documents/upload")
  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Roles("ADMIN", "SUPERADMIN", "TEACHER", "STUDENT")
  @ApiOperation({
    summary: "Upload a PDF through the API (up to 5 MB)",
    description:
      "Send the raw PDF as the request body with Content-Type: application/pdf. The target folder goes in the x-upload-folder header.",
  })
  @ApiCreatedResponse({ description: "Document stored" })
  async uploadDocumentFile(
    @CurrentUser() actor: AuthenticatedUser,
    @Req() request: Request,
    @Headers("x-upload-folder") folder: string | undefined,
  ) {
    const body: unknown = request.body;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      throw new NotFoundException("PDF file is required");
    }

    const stored = await this.storage.uploadDocumentFile(body, folder, actor);

    const origin = `${request.protocol}://${request.get("host")}`;
    const url = signDocumentUrl(
      `${origin}/v1/storage/files?key=${encodeURIComponent(stored.key)}`,
    );

    return { ...stored, url, uploadUrl: "", expiresIn: 0 };
  }

  @Public()
  @Get("files")
  @ApiOperation({ summary: "Serve a stored file" })
  @ApiOkResponse({ description: "File contents" })
  async serveFile(
    @Query("key") key: string | undefined,
    @Query("expires") expires: string | undefined,
    @Query("sig") sig: string | undefined,
    @Res() response: Response,
  ) {
    if (!key || key.length > 512) {
      throw new NotFoundException("File key is required");
    }
    if (expires && !/^[0-9]+$/.test(expires)) {
      throw new ForbiddenException("Invalid or expired document link");
    }
    if (sig && !/^[A-Za-z0-9_-]+$/.test(sig)) {
      throw new ForbiddenException("Invalid or expired document link");
    }

    // Validate key to prevent path traversal and ensure safe pattern
    if (!validateFileKey(key)) {
      throw new NotFoundException("Invalid file key");
    }

    // Documents require a short-lived signed URL. The key alone (or an
    // externally generated URL) must never unlock a document.
    const isDocument = isDocumentKey(key);
    if (isDocument && !verifyDocumentSignature(key, expires, sig)) {
      throw new ForbiddenException(
        "This document link is invalid or has expired.",
      );
    }

    const file = await this.storage.getObject(key);

    response.setHeader("Content-Type", file.contentType);
    response.setHeader("Content-Length", String(file.body.length));
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Content-Security-Policy", "sandbox");
    // Images may render inline, but documents (PDFs) are always downloads:
    // this avoids rendering untrusted PDFs inside the browser and reduces
    // phishing / PDF-viewer exploit surface. The key was validated above, so
    // the filename cannot contain quotes or CR/LF (header injection).
    response.setHeader(
      "Content-Disposition",
      `${isDocument ? "attachment" : "inline"}; filename="${key.split("/").pop() ?? "file"}"`,
    );
    response.setHeader(
      "Cache-Control",
      isDocument ? "private, no-store" : "public, max-age=31536000, immutable",
    );
    response.end(file.body);
  }
}
