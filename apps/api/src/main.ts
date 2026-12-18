import "reflect-metadata";

import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import type { Request, Response } from "express";

import { AppModule } from "./app.module.js";
import { requestLogger } from "./common/middleware/request-logger.middleware.js";
import { initMonitoring } from "./common/monitoring.js";

function assertSecurityConfig(isProduction: boolean): void {
  if (!isProduction) return;

  const jwtSecret = process.env.JWT_SECRET ?? "";
  const weakJwt =
    jwtSecret.length < 32 ||
    /change-me|default|secret|example|localhost/i.test(jwtSecret);
  if (weakJwt) {
    throw new Error(
      "JWT_SECRET must be set to a strong random value (>= 32 chars) in production.",
    );
  }

  const fileSecret = process.env.FILE_URL_SECRET ?? "";
  if (!fileSecret) {
    throw new Error(
      "FILE_URL_SECRET must be set to a strong random value (>= 32 chars) in production. Do not reuse JWT_SECRET.",
    );
  }
  if (fileSecret.length < 32) {
    throw new Error(
      "FILE_URL_SECRET must be >= 32 chars (use a strong random value).",
    );
  }
  if (fileSecret === jwtSecret) {
    throw new Error(
      "FILE_URL_SECRET must be different from JWT_SECRET. Use a separate strong random value.",
    );
  }
}

async function bootstrap(): Promise<void> {
  initMonitoring();

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const isProduction = process.env.NODE_ENV === "production";
  assertSecurityConfig(isProduction);

  const corsOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (isProduction && corsOrigins.length === 0) {
    throw new Error("CORS_ORIGINS must be configured in production.");
  }

  const exactCorsOrigins = new Set(corsOrigins.filter((o) => !o.includes("*")));
  const wildcardCorsOrigins = corsOrigins
    .filter((o) => o.includes("*"))
    .map((pattern) => {
      // Support wildcard subdomain patterns like https://*.lernialms.com.
      // Escape regex metacharacters, then allow one DNS label where '*' appears.
      const escaped = pattern
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, "[a-z0-9](?:[a-z0-9-]*[a-z0-9])?");
      return new RegExp(`^${escaped}$`, "i");
    });

  app.setGlobalPrefix("v1");
  app.use(requestLogger);
  app.use(cookieParser());
  app.use(
    helmet({
      // The API is consumed cross-origin by the web app and serves stored
      // files (avatars, PDFs), so CORP must stay cross-origin.
      crossOriginResourcePolicy: { policy: "cross-origin" },
      // Basic CSP for API endpoints
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: isProduction ? [] : null,
        },
      },
      hsts: isProduction
        ? {
            maxAge: 31536000,
            includeSubDomains: true,
            preload: true,
          }
        : false,
      frameguard: { action: "deny" },
      noSniff: true,
      xssFilter: true,
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    }),
  );

  // Permissions-Policy header (not included in Helmet 8)
  app.use((_req: Request, res: Response, next: () => void) => {
    res.setHeader(
      "Permissions-Policy",
      "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), fullscreen=(self)",
    );
    next();
  });
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Allow non-browser/server-to-server requests with no Origin header.
      if (!origin) return callback(null, true);
      if (exactCorsOrigins.has(origin)) return callback(null, true);
      if (wildcardCorsOrigins.some((re) => re.test(origin))) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    // Retry-After is not CORS-safelisted; expose it so browser clients can
    // read it when the body is unavailable (e.g. proxy-generated 429s).
    exposedHeaders: ["Retry-After"],
  });
  // Only trust a single reverse-proxy hop. Deployments that expose the API
  // directly must remove this so clients cannot spoof X-Forwarded-For.
  app.set("trust proxy", 1);

  // Images are compressed client-side (<100 kB). Large PDFs still use the
  // presigned PUT, so JSON bodies stay small.
  app.useBodyParser("json", { limit: "1mb" });
  app.useBodyParser("urlencoded", { limit: "1mb", extended: true });
  // PDFs can also be sent to POST /storage/documents/upload as a raw body with
  // Content-Type: application/pdf. Browsers block the direct bucket PUT when
  // the bucket has no CORS rule, so this keeps uploads working from any device.
  app.useBodyParser("raw", { type: "application/pdf", limit: "6mb" });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();

  // Never publish the full API surface in production.
  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle("LerniaLMS API")
      .setDescription(
        "LerniaLMS platform API. Use a bearer access token for protected endpoints. The refresh token is stored in an httpOnly cookie.",
      )
      .setVersion("0.1.0")
      .addBearerAuth()
      .addCookieAuth("lernia_refresh")
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup("docs", app, document);
  }

  const port = Number(process.env.PORT ?? 4000);
  const host = process.env.API_HOST ?? (isProduction ? "127.0.0.1" : "0.0.0.0");
  await app.listen(port, host);

  console.log(`LerniaLMS API: http://localhost:${port}/v1`);
  if (!isProduction) {
    console.log(`Swagger: http://localhost:${port}/docs`);
  }
}

void bootstrap();
