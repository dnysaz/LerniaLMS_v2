import "reflect-metadata";

import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";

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
  if (fileSecret && fileSecret.length < 32) {
    throw new Error(
      "FILE_URL_SECRET must be >= 32 chars when set (use a strong random value).",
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
    }),
  );
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });
  // Only trust a single reverse-proxy hop. Deployments that expose the API
  // directly must remove this so clients cannot spoof X-Forwarded-For.
  app.set("trust proxy", 1);

  // Images are compressed client-side (<100 kB). PDFs are uploaded directly to
  // object storage with a presigned PUT, so the API never buffers large bodies.
  app.useBodyParser("json", { limit: "1mb" });
  app.useBodyParser("urlencoded", { limit: "1mb", extended: true });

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
  await app.listen(port, "0.0.0.0");

  console.log(`LerniaLMS API: http://localhost:${port}/v1`);
  if (!isProduction) {
    console.log(`Swagger: http://localhost:${port}/docs`);
  }
}

void bootstrap();
