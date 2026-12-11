import { randomUUID } from "node:crypto";

import type { NextFunction, Request, Response } from "express";

import { recordRequestTrace } from "../request-trace.js";

/**
 * Assigns a request id, echoes it back to the caller and emits one structured
 * log line per request. Logs stay JSON so they can be shipped to any log
 * collector without a parsing rule.
 */
export function requestLogger(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const incoming = request.get("x-request-id");
  const requestId =
    incoming && /^[A-Za-z0-9._-]{1,128}$/.test(incoming) ? incoming : randomUUID();

  response.setHeader("x-request-id", requestId);

  const startedAt = process.hrtime.bigint();

  response.on("finish", () => {
    const durationMs =
      Number(process.hrtime.bigint() - startedAt) / 1_000_000;

    const roundedMs = Math.round(durationMs * 100) / 100;
    const ip = request.ip ?? null;
    const userAgent = request.get("user-agent") ?? null;
    const user = (request as any).user as
      | { id?: string; name?: string; role?: string }
      | undefined;

    recordRequestTrace({
      at: new Date().toISOString(),
      method: request.method,
      path: request.originalUrl,
      statusCode: response.statusCode,
      durationMs: roundedMs,
      ip,
      userAgent,
      userId: user?.id ?? null,
      userName: user?.name ?? null,
      role: user?.role ?? null,
    });

    console.log(
      JSON.stringify({
        level: response.statusCode >= 500 ? "error" : "info",
        type: "http_request",
        requestId,
        method: request.method,
        path: request.originalUrl,
        statusCode: response.statusCode,
        durationMs: roundedMs,
        ip,
        userAgent,
        timestamp: new Date().toISOString(),
      }),
    );
  });

  next();
}
