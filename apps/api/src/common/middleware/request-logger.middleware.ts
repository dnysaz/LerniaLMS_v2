import { randomUUID } from "node:crypto";

import type { NextFunction, Request, Response } from "express";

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

    console.log(
      JSON.stringify({
        level: response.statusCode >= 500 ? "error" : "info",
        type: "http_request",
        requestId,
        method: request.method,
        path: request.originalUrl,
        statusCode: response.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
        ip: request.ip,
        userAgent: request.get("user-agent") ?? null,
        timestamp: new Date().toISOString(),
      }),
    );
  });

  next();
}
