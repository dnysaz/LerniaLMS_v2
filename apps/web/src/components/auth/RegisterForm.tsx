"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { PasswordField, TextField } from "@/components/auth/Fields";
import { Icon } from "@/components/ui/Icon";
import { ApiError, authApi, ensureCsrfToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { redirectAfterAuth } from "@/lib/redirect";

export function RegisterForm() {
  const router = useRouter();
  const { user, ready, accessToken, register } = useAuth();

  const [schoolName, setSchoolName] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);
  const [verificationPending, setVerificationPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNote, setResendNote] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user && !createdEmail) {
      redirectAfterAuth(user.role, null, router);
    }
  }, [ready, user, createdEmail, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError("Password confirmation does not match.");
      return;
    }

    setSubmitting(true);

    try {
      const created = await register({
        schoolName: schoolName.trim(),
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setVerificationPending(created.verificationEmailPending === true);
      setCreatedEmail(created.user.email);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Registration failed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    setResending(true);
    setResendNote(null);

    try {
      const csrf = await ensureCsrfToken();
      const result = await authApi.resendVerification(accessToken, csrf);

      setVerificationPending(!result.sent && !result.alreadyVerified);
      setResendNote(
        result.alreadyVerified
          ? "This email is already confirmed."
          : result.sent
            ? "Confirmation email sent again."
            : "Still not delivered. Email delivery must be configured on the server first.",
      );
    } catch (caught) {
      setResendNote(
        caught instanceof ApiError
          ? caught.message
          : "Could not resend the confirmation email.",
      );
    } finally {
      setResending(false);
    }
  }

  if (createdEmail) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          <p className="flex items-center gap-2 font-bold">
            <Icon name="check" className="h-4 w-4" />
            School account created
          </p>
          <p className="mt-1 break-all font-normal">
            {verificationPending
              ? `We could not send the confirmation link to ${createdEmail} yet. You can continue to your dashboard and resend it later.`
              : `We sent a confirmation link to ${createdEmail}. Open it to confirm your email address.`}
          </p>
        </div>

        {resendNote ? (
          <p className="text-xs text-mute">{resendNote}</p>
        ) : null}

        <button
          type="button"
          onClick={() => user && redirectAfterAuth(user.role, null, router)}
          className="btn btn-p w-full"
        >
          Continue to dashboard <Icon name="arrow" className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={handleResendVerification}
          disabled={resending}
          className="btn btn-o w-full disabled:cursor-not-allowed disabled:opacity-60"
        >
          {resending ? "Sending…" : "Resend confirmation email"}
        </button>
      </div>
    );
  }

  return (
    <>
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
          id="schoolName"
          label="School name"
          value={schoolName}
          onChange={(event) => setSchoolName(event.target.value)}
          placeholder="Springfield Academy"
          autoComplete="organization"
          required
          minLength={2}
          maxLength={120}
        />

        <TextField
          id="name"
          label="Admin full name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Alex Morgan"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
        />

        <TextField
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="admin@school.sch.id"
          autoComplete="email"
          inputMode="email"
          required
        />

        <PasswordField
          id="password"
          label="Password"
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
          label="Repeat password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          placeholder="Re-enter password"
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
              Creating account…
            </>
          ) : (
            <>
              Create school account <Icon name="arrow" className="h-5 w-5" />
            </>
          )}
        </button>
      </form>

      <p className="mt-5 text-sm text-mute">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
