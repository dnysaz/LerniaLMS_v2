import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { ValidationPipe } from "@nestjs/common";
import cookieParser from "cookie-parser";
import session from "express-session";

import { AppModule } from "./app.module.js";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const corsOrigins = (
    process.env.CORS_ORIGINS ?? "http://localhost:3000"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.setGlobalPrefix("v1");
  app.use(cookieParser());
  app.use(
    session({
      secret: process.env.JWT_SECRET ?? "dev-only-jwt-secret-change-me-0123456789abcdef",
      resave: false,
      saveUninitialized: false,
      cookie: { maxAge: 24 * 60 * 60 * 1000 },
    }),
  );
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });
  app.set("trust proxy", 1);

  // Course covers and uploaded PDF materials are sent as data URLs, so the
  // default 100 kB JSON limit is far too small.
  app.useBodyParser("json", { limit: "8mb" });
  app.useBodyParser("urlencoded", { limit: "8mb", extended: true });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();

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

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, "0.0.0.0");

  console.log(`LerniaLMS API: http://localhost:${port}/v1`);
  console.log(`Swagger: http://localhost:${port}/docs`);
}

void bootstrap();