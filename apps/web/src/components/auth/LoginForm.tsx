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
      redirectAfterAuth(signedIn.role, next, router);
    } catch (caught) {
      if (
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

  const message = error;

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
          disabled={submitting}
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
