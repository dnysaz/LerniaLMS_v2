import * as Sentry from "@sentry/nestjs";

/**
 * Monitoring is opt-in: without SENTRY_DSN the API behaves exactly as before.
 * Structured request logs and `/health` probes remain the baseline signal.
 */
export function initMonitoring(): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV ?? "development",
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
  });
}

export function captureException(exception: unknown): void {
  if (!process.env.SENTRY_DSN) return;
  Sentry.captureException(exception);
}
