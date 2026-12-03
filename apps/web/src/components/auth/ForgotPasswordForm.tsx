"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { TextField } from "@/components/auth/Fields";
import { Icon } from "@/components/ui/Icon";
import { ApiError, authApi, ensureCsrfToken } from "@/lib/api";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const csrf = await ensureCsrfToken();
      const result = await authApi.forgotPassword(email.trim(), csrf);
      setMessage(result.message);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not send the reset link. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (message) {
    return (
      <>
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          <p className="flex items-center gap-2 font-bold">
            <Icon name="check" className="h-4 w-4" />
            Check your inbox
          </p>
          <p className="mt-1 font-normal">
            {message} The link expires in 60 minutes and can be used once.
          </p>
        </div>

        <p className="mt-5 text-sm text-mute">
          Didn&apos;t get the email? Check the spam folder, or{" "}
          <button
            type="button"
            onClick={() => {
              setMessage(null);
              setEmail("");
            }}
            className="font-bold text-brand hover:underline"
          >
            try another address
          </button>
          .
        </p>

        <p className="mt-3 text-sm text-mute">
          <Link href="/login" className="font-bold text-brand hover:underline">
            Back to sign in
          </Link>
        </p>
      </>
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
            Sending link…
          </>
        ) : (
          <>
            Send reset link <Icon name="arrow" className="h-5 w-5" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-mute">
        Remembered it?{" "}
        <Link href="/login" className="font-bold text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
