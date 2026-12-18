"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";

import { PasswordField, TextField } from "@/components/auth/Fields";
import { Icon } from "@/components/ui/Icon";
import { ApiError, authApi, ensureCsrfToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { redirectAfterAuth } from "@/lib/redirect";

type LoginFormProps = {
  mode?: "admin" | "tenant";
  roleHint?: "TEACHER" | "STUDENT";
};

/** Slug of the school subdomain serving this page (`school_slug` cookie). */
function readSchoolSlug(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)school_slug=([^;]+)/);
  const value = match?.[1];
  return value ? decodeURIComponent(value) : null;
}

type LoginRetry = {
  /** Absolute epoch ms: the countdown is derived from this, not from a tick count. */
  retryAt: number;
  code?: string;
  email?: string;
};

const LOGIN_RETRY_KEY = "lernia.loginRetry";

function readLoginRetry(): LoginRetry | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOGIN_RETRY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LoginRetry>;
    if (
      typeof parsed.retryAt !== "number" ||
      !Number.isFinite(parsed.retryAt) ||
      parsed.retryAt <= Date.now()
    ) {
      window.localStorage.removeItem(LOGIN_RETRY_KEY);
      return null;
    }
    return {
      retryAt: parsed.retryAt,
      code: typeof parsed.code === "string" ? parsed.code : undefined,
      email: typeof parsed.email === "string" ? parsed.email : undefined,
    };
  } catch {
    return null;
  }
}

function saveLoginRetry(retry: LoginRetry): void {
  try {
    window.localStorage.setItem(LOGIN_RETRY_KEY, JSON.stringify(retry));
  } catch {
    // Storage can be unavailable (private mode); the in-memory timer still works.
  }
}

function clearLoginRetry(): void {
  try {
    window.localStorage.removeItem(LOGIN_RETRY_KEY);
  } catch {
    // Ignore storage failures.
  }
}

function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function LoginForm({ mode = "admin", roleHint }: LoginFormProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready, login } = useAuth();
  const t = useTranslations("auth.login");
  const tc = useTranslations("auth.common");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const [portalDenied, setPortalDenied] = useState(false);
  const [portalLink, setPortalLink] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const [resendFailed, setResendFailed] = useState(false);
  const [retry, setRetry] = useState<LoginRetry | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const next = searchParams.get("next");
  const justReset = searchParams.get("reset") === "1";
  // Set when the API sent the user here because the session ended.
  const sessionExpired = searchParams.get("expired") === "1";

  useEffect(() => {
    if (!ready || !user) return;

    if (mode === "tenant") {
      // The school subdomain only serves teacher and student areas. A session
      // from the main site (admin/superadmin), or from another school, would
      // be sent to /app or /teacher, and the middleware bounces that straight
      // back to the home page — the login form then vanished after a moment.
      if (user.role !== "TEACHER" && user.role !== "STUDENT") return;

      const slug = readSchoolSlug();
      if (slug && user.schoolSlug !== slug) return;
    }

    redirectAfterAuth(user.role, next, router);
  }, [ready, user, next, router, mode]);

  // Restore the deadline saved by a previous attempt. Because we store the
  // absolute timestamp, a reload continues from the remaining time.
  useEffect(() => {
    setRetry(readLoginRetry());
  }, []);

  useEffect(() => {
    if (!retry) return;

    const tick = () => {
      const seconds = Math.max(
        0,
        Math.ceil((retry.retryAt - Date.now()) / 1000),
      );
      setRemainingSeconds(seconds);
      if (seconds === 0) {
        clearLoginRetry();
        setRetry(null);
        setError(null);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [retry]);

  // A rate limit is per IP and blocks everyone on this browser; an account
  // lockout only applies to the email that was locked.
  const retryApplies =
    retry !== null &&
    (retry.code !== "ACCOUNT_LOCKED" ||
      !retry.email ||
      retry.email.toLowerCase() === email.trim().toLowerCase());

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setUnverified(false);
    setPortalDenied(false);
    setPortalLink(null);
    setResendSent(false);
    setResendFailed(false);
    setSubmitting(true);

    try {
      const signedIn = await login(email.trim(), password, roleHint);
      clearLoginRetry();
      setRetry(null);
      redirectAfterAuth(signedIn.role, next, router);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 429) {
        if (caught.retryAt) {
          const nextRetry: LoginRetry = {
            retryAt: caught.retryAt,
            code: caught.code ?? "RATE_LIMITED",
          };
          saveLoginRetry(nextRetry);
          setRetry(nextRetry);
        }
        setError(t("tooManyAttempts"));
      } else if (
        caught instanceof ApiError &&
        caught.retryAt &&
        (caught.code === "ACCOUNT_LOCKED" || caught.status === 403)
      ) {
        const nextRetry: LoginRetry = {
          retryAt: caught.retryAt,
          code: "ACCOUNT_LOCKED",
          email: email.trim(),
        };
        saveLoginRetry(nextRetry);
        setRetry(nextRetry);
        setError(t("accountLocked"));
      } else if (
        caught instanceof ApiError &&
        caught.status === 403 &&
        /verify your email/i.test(caught.message)
      ) {
        // Correct password, but the account has not confirmed its email yet.
        // Show the localized message and offer to resend the confirmation.
        setUnverified(true);
        setError(t("verifyEmailBeforeSignIn"));
      } else if (
        caught instanceof ApiError &&
        caught.status === 403 &&
        /school domain|school portal|contact your school admin/i.test(
          caught.message,
        )
      ) {
        // Teacher/student account on the main login page: the server only
        // tells them to use their school subdomain (it includes the portal
        // link). Replace that with clear guidance to ask their school admin
        // for the portal link and show the link when the server sent one.
        const link = caught.message.match(/https:\/\/[^\s]+/)?.[0] ?? null;
        setPortalDenied(true);
        setPortalLink(link);
        setError(t("schoolPortalOnly"));
      } else {
        setError(
          caught instanceof ApiError
            ? caught.message
            : tc("loginFailed"),
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendConfirmation() {
    setResending(true);
    setResendFailed(false);

    try {
      const csrf = await ensureCsrfToken();
      await authApi.resendVerificationByEmail(email.trim(), csrf);
      setResendSent(true);
    } catch {
      setResendFailed(true);
    } finally {
      setResending(false);
    }
  }

  // After a reload the error state is empty, but the persisted deadline is
  // still active — show the same explanation alongside the live countdown.
  const message =
    error ??
    (retryApplies
      ? retry?.code === "ACCOUNT_LOCKED"
        ? t("accountLocked")
        : t("tooManyAttempts")
      : null);

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {resendSent ? (
          <div
            role="status"
            className="flex gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
          >
            <span className="mt-0.5 h-4 w-4 shrink-0">
              <Icon name="check" className="h-4 w-4" />
            </span>
            {t("resendConfirmationSent")}
          </div>
        ) : message ? (
          <div
            role="alert"
            className="flex gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
          >
            <span className="mt-0.5 h-4 w-4 shrink-0">
              <Icon name="shield" className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p>{message}</p>
              {retryApplies ? (
                <p className="mt-1 font-bold tabular-nums">
                  {t("tryAgainIn", {
                    time: formatCountdown(remainingSeconds),
                  })}
                </p>
              ) : null}
              {portalDenied && portalLink ? (
                <p className="mt-2 break-all text-xs font-semibold">
                  {t("schoolPortalLink")}{" "}
                  <a
                    href={portalLink}
                    className="font-bold text-brand hover:underline"
                  >
                    {portalLink}
                  </a>
                </p>
              ) : null}
              {unverified ? (
                <>
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resending}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-white/60 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white/10 dark:text-red-300 dark:hover:bg-white/15"
                  >
                    <Icon name="mail" className="h-4 w-4" />
                    {resending ? tc("sending") : t("resendConfirmation")}
                  </button>
                  {resendFailed ? (
                    <p className="mt-2 text-xs font-semibold">
                      {t("resendConfirmationFailed")}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
        ) : justReset ? (
          <div
            role="status"
            className="flex gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
          >
            <span className="mt-0.5 h-4 w-4 shrink-0">
              <Icon name="check" className="h-4 w-4" />
            </span>
            {t("passwordUpdated")}
          </div>
        ) : sessionExpired ? (
          <div
            role="status"
            className="flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-300"
          >
            <span className="mt-0.5 h-4 w-4 shrink-0">
              <Icon name="shield" className="h-4 w-4" />
            </span>
            {t("sessionExpired")}
          </div>
        ) : null}

        <TextField
          id="email"
          label={tc("email")}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={tc("emailPlaceholder")}
          autoComplete="email"
          inputMode="email"
          required
        />

        <div>
          <PasswordField
            id="password"
            label={tc("password")}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={tc("passwordPlaceholder")}
            autoComplete="current-password"
            required
          />
          <div className="mt-2 text-right">
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-brand hover:underline"
            >
              {t("forgotPassword")}
            </Link>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || retryApplies}
          className="btn btn-p w-full disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
              {tc("signingIn")}
            </>
          ) : (
            <>
              {tc("signIn")} <Icon name="arrow" className="h-5 w-5" />
            </>
          )}
        </button>
      </form>

      <p className="mt-5 text-sm text-mute">
        {mode === "tenant" ? (
          roleHint === "TEACHER" ? (
            <>
              {t("studentQuestion")}{" "}
              <Link href="/student/login" className="font-bold text-brand hover:underline">
                {t("studentLogin")}
              </Link>
            </>
          ) : roleHint === "STUDENT" ? (
            <>
              {t("teacherQuestion")}{" "}
              <Link href="/teacher/login" className="font-bold text-brand hover:underline">
                {t("teacherLogin")}
              </Link>
            </>
          ) : null
        ) : (
          <>
            {t("noAccount")}{" "}
            <Link href="/register" className="font-bold text-brand hover:underline">
              {t("registerSchool")}
            </Link>
          </>
        )}
      </p>
    </>
  );
}
