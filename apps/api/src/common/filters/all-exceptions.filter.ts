import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Request, Response } from "express";

import { captureException } from "../monitoring.js";

type ErrorBody = {
  statusCode: number;
  message: string | string[];
  error?: string;
  /** Machine-readable reason, e.g. RATE_LIMITED or ACCOUNT_LOCKED. */
  code?: string;
  /** Absolute ISO timestamp when a retry is allowed. */
  retryAt?: string;
  retryAfterSeconds?: number;
  path: string;
  timestamp: string;
};

/**
 * Keeps error responses consistent and prevents Prisma internals from leaking
 * to clients.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = "Internal server error";
    let error: string | undefined;
    let code: string | undefined;
    let retryAt: string | undefined;
    let retryAfterSeconds: number | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === "string") {
        message = body;
      } else if (body && typeof body === "object") {
        const payload = body as {
          message?: string | string[];
          error?: string;
          code?: string;
          retryAt?: string;
          retryAfterSeconds?: number;
        };
        message = payload.message ?? exception.message;
        error = payload.error;
        code = payload.code;
        retryAt = payload.retryAt;
        retryAfterSeconds = payload.retryAfterSeconds;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === "P2002") {
        status = HttpStatus.CONFLICT;
        message = "A record with that value already exists";
      } else if (exception.code === "P2025") {
        status = HttpStatus.NOT_FOUND;
        message = "Record not found";
      } else {
        this.logger.error(
          `Prisma error ${exception.code} on ${request.method} ${request.url}`,
          exception.stack,
        );
        captureException(exception);
      }
    } else {
      this.logger.error(
        `Unhandled error on ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
      captureException(exception);
    }

    const body: ErrorBody = {
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
      ...(error ? { error } : {}),
      ...(code ? { code } : {}),
      ...(retryAt ? { retryAt } : {}),
      ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
    };

    response.status(status).json(body);
  }
}
