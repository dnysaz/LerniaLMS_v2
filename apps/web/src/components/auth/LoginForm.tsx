"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";

import { PasswordField, TextField } from "@/components/auth/Fields";
import { Icon } from "@/components/ui/Icon";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { redirectAfterAuth } from "@/lib/redirect";

type LoginFormProps = {
  mode?: "admin" | "tenant";
  roleHint?: "TEACHER" | "STUDENT";
};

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

  const next = searchParams.get("next");
  const justReset = searchParams.get("reset") === "1";

  useEffect(() => {
    if (ready && user) {
      redirectAfterAuth(user.role, next, router);
    }
  }, [ready, user, next, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const signedIn = await login(email.trim(), password);
      redirectAfterAuth(signedIn.role, next, router);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : tc("loginFailed"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  const message = error;

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {message ? (
          <div
            role="alert"
            className="flex gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
          >
            <span className="mt-0.5 h-4 w-4 shrink-0">
              <Icon name="shield" className="h-4 w-4" />
            </span>
            {message}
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
