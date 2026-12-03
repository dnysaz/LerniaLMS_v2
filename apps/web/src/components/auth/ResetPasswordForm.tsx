"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { PasswordField } from "@/components/auth/Fields";
import { Icon } from "@/components/ui/Icon";
import { ApiError, authApi, ensureCsrfToken } from "@/lib/api";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completedEmail, setCompletedEmail] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError("Password confirmation does not match.");
      return;
    }

    setSubmitting(true);

    try {
      const csrf = await ensureCsrfToken();
      const result = await authApi.resetPasswordWithToken(token, password, csrf);
      setCompletedEmail(result.email);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not reset your password. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
        >
          This reset link is missing its token. Request a new link to continue.
        </div>
        <Link href="/forgot-password" className="btn btn-p w-full">
          Request a new link
        </Link>
      </div>
    );
  }

  if (completedEmail) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          <p className="flex items-center gap-2 font-bold">
            <Icon name="check" className="h-4 w-4" />
            Password updated
          </p>
          <p className="mt-1 break-all font-normal">
            The password for {completedEmail} has been changed. Sign in with
            your new password.
          </p>
        </div>
        <Link href="/login?reset=1" className="btn btn-p w-full">
          Sign in <Icon name="arrow" className="h-5 w-5" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="flex gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
        >
          <span className="mt-0.5 h-4 w-4 shrink-0">
            <Icon name="shield" className="h-4 w-4" />
          </span>
          {error}
        </div>
      ) : null}

      <PasswordField
        id="password"
        label="New password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="At least 8 characters"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={72}
      />

      <PasswordField
        id="confirm"
        label="Repeat new password"
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        placeholder="Re-enter new password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={72}
      />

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
            Updating password…
          </>
        ) : (
          <>
            Set new password <Icon name="arrow" className="h-5 w-5" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-mute">
        Link expired?{" "}
        <Link
          href="/forgot-password"
          className="font-bold text-brand hover:underline"
        >
          Request a new one
        </Link>
      </p>
    </form>
  );
}
