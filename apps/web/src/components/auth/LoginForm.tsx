"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { PasswordField, TextField } from "@/components/auth/Fields";
import { Icon } from "@/components/ui/Icon";
import { ApiError, googleAuthUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { redirectAfterAuth } from "@/lib/redirect";

const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready, login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const next = searchParams.get("next");
  const authError = searchParams.get("authError");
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
          : "Login failed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const message = authError
    ? "Google login failed. Make sure your Google account is registered at the school."
    : error;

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
            Your password was updated. Sign in with your new password.
          </div>
        ) : null}

        <TextField
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="name@school.sch.id"
          autoComplete="email"
          inputMode="email"
          required
        />

        <div>
          <PasswordField
            id="password"
            label="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
            autoComplete="current-password"
            required
          />
          <div className="mt-2 text-right">
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-brand hover:underline"
            >
              Forgot password?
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
              Signing in…
            </>
          ) : (
            <>
              Sign in <Icon name="arrow" className="h-5 w-5" />
            </>
          )}
        </button>

        {googleEnabled ? (
          <>
            <div className="flex items-center gap-3 py-1 text-xs font-semibold uppercase tracking-wide text-mute">
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>
            <a href={googleAuthUrl} className="btn btn-o w-full">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.4 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.4a12 12 0 0 0 0 10.7l4-3z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.6 11.6 0 0 0 12 0 12 12 0 0 0 1.4 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"
                />
              </svg>
              Sign in with Google
            </a>
          </>
        ) : null}
      </form>

      <p className="mt-5 text-sm text-mute">
        Don't have a school account yet?{" "}
        <Link href="/register" className="font-bold text-brand hover:underline">
          Register school
        </Link>
      </p>
    </>
  );
}
