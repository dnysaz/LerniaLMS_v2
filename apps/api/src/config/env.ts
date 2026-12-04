import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(64, "JWT_SECRET must be at least 64 characters (512 bits)"),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  WEB_URL: z.string().default("http://localhost:3000"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z
    .string()
    .default("http://localhost:4000/v1/auth/google/callback"),
  // Brevo transactional email. Optional: account creation still works and the
  // UI reports that credentials could not be delivered when this is missing.
  BREVO_API_KEY: z.string().optional(),
  BREVO_SENDER_EMAIL: z.string().optional(),
  BREVO_SENDER_NAME: z.string().optional(),
  // Inbox that receives public contact-form submissions. Defaults to
  // hello@lernialms.com when unset or invalid.
  CONTACT_INBOX_EMAIL: z.string().trim().optional(),
  // Brevo SMTP relay credentials are only kept for reference; the API uses the
  // v3 API key above. LOGIN doubles as the default sender address.
  LOGIN: z.string().optional(),
  SMTP_SERVER: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  // Cloudflare R2 / S3-compatible object storage for uploaded images.
  // R2_* names take precedence; the shorter aliases match the existing .env.
  R2_ENDPOINT: z.string().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_PUBLIC_URL: z.string().optional(),
  S3_API: z.string().optional(),
  ACCOUNT_ID: z.string().optional(),
  ACCESS_KEY_ID: z.string().optional(),
  SECRET_ACCESS_KEY: z.string().optional(),
  BUCKET_NAME: z.string().optional(),
  // Optional error monitoring. Leave empty to disable.
  SENTRY_DSN: z.string().optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): AppEnv {
  const parsed = envSchema.safeParse(config);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return parsed.data;
}
