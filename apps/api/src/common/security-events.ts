import { Logger } from "@nestjs/common";
import { captureException } from "./monitoring.js";

export type SecurityEventType =
  | "login_failed"
  | "login_blocked"
  | "login_success"
  | "logout"
  | "token_refresh"
  | "token_reuse_detected"
  | "password_changed"
  | "password_reset_requested"
  | "password_reset_completed"
  | "email_verification_requested"
  | "email_verification_completed"
  | "account_locked"
  | "account_unlocked"
  | "account_suspended"
  | "account_deleted"
  | "registration_attempt"
  | "registration_blocked"
  | "csrf_failure"
  | "permission_denied";

export interface SecurityEvent {
  type: SecurityEventType;
  userId?: string;
  email?: string;
  schoolId?: string;
  ip?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
  timestamp: string;
  severity: "info" | "warning" | "critical";
}

const logger = new Logger("SecurityEvents");

const SEVERITY_LEVELS: Record<SecurityEventType, SecurityEvent["severity"]> = {
  login_failed: "warning",
  login_blocked: "critical",
  login_success: "info",
  logout: "info",
  token_refresh: "info",
  token_reuse_detected: "critical",
  password_changed: "info",
  password_reset_requested: "info",
  password_reset_completed: "info",
  email_verification_requested: "info",
  email_verification_completed: "info",
  account_locked: "critical",
  account_unlocked: "warning",
  account_suspended: "warning",
  account_deleted: "warning",
  registration_attempt: "info",
  registration_blocked: "warning",
  csrf_failure: "warning",
  permission_denied: "warning",
};

export function logSecurityEvent(event: Omit<SecurityEvent, "timestamp" | "severity">): void {
  const severity = SEVERITY_LEVELS[event.type] ?? "info";
  const fullEvent: SecurityEvent = {
    ...event,
    timestamp: new Date().toISOString(),
    severity,
  };

  const logMessage = `[SECURITY] ${event.type} ${JSON.stringify({
    userId: event.userId,
    email: event.email,
    schoolId: event.schoolId,
    ip: event.ip,
    ...event.details,
  })}`;

  switch (severity) {
    case "critical":
      logger.error(logMessage);
      captureException(new Error(`Security event: ${event.type}`));
      break;
    case "warning":
      logger.warn(logMessage);
      break;
    case "info":
    default:
      logger.log(logMessage);
      break;
  }
}

export function logLoginFailed(
  email: string,
  ip?: string,
  userAgent?: string,
  details?: Record<string, unknown>,
): void {
  logSecurityEvent({
    type: "login_failed",
    email,
    ip,
    userAgent,
    details,
  });
}

export function logLoginBlocked(
  email: string,
  remainingMinutes: number,
  ip?: string,
  userAgent?: string,
): void {
  logSecurityEvent({
    type: "login_blocked",
    email,
    ip,
    userAgent,
    details: { remainingMinutes },
  });
}

export function logLoginSuccess(
  userId: string,
  email: string,
  role: string,
  schoolId?: string,
  ip?: string,
  userAgent?: string,
): void {
  logSecurityEvent({
    type: "login_success",
    userId,
    email,
    schoolId,
    ip,
    userAgent,
    details: { role },
  });
}

export function logTokenReuseDetected(
  userId: string,
  email: string,
  ip?: string,
): void {
  logSecurityEvent({
    type: "token_reuse_detected",
    userId,
    email,
    ip,
  });
}

export function logPasswordChanged(
  userId: string,
  email: string,
  role: string,
  schoolId?: string,
  ip?: string,
): void {
  logSecurityEvent({
    type: "password_changed",
    userId,
    email,
    schoolId,
    ip,
    details: { role },
  });
}

export function logAccountLocked(
  userId: string,
  email: string,
  ip?: string,
  failedAttempts?: number,
): void {
  logSecurityEvent({
    type: "account_locked",
    userId,
    email,
    ip,
    details: { failedAttempts },
  });
}

export function logTokenRefresh(
  userId: string,
  email: string,
  role: string,
  schoolId?: string,
  ip?: string,
): void {
  logSecurityEvent({
    type: "token_refresh",
    userId,
    email,
    schoolId,
    ip,
    details: { role },
  });
}

export function logLogout(
  userId: string,
  email: string,
  ip?: string,
): void {
  logSecurityEvent({
    type: "logout",
    userId,
    email,
    ip,
  });
}

export function logPermissionDenied(
  userId: string,
  email: string,
  resource: string,
  ip?: string,
): void {
  logSecurityEvent({
    type: "permission_denied",
    userId,
    email,
    ip,
    details: { resource },
  });
}