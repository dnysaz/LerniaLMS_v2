"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";

import { PasswordField } from "@/components/auth/Fields";
import { Icon } from "@/components/ui/Icon";
import { ApiError, authApi, ensureCsrfToken } from "@/lib/api";

export function ResetPasswordForm() {
  const t = useTranslations("auth.reset");
  const tc = useTranslations("auth.common");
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
      setError(tc("passwordMismatch"));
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
          : t("failed"),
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
          {t("missingToken")}
        </div>
        <Link href="/forgot-password" className="btn btn-p w-full">
          {t("requestNew")}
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
            {t("updated")}
          </p>
          <div className="mt-1 flex items-center gap-1">
            <p className="break-all font-normal">
              {t("updatedFor", { email: completedEmail })}
            </p>
            <CopyEmailButton email={completedEmail} />
          </div>
        </div>
        <Link href="/login?reset=1" className="btn btn-p w-full">
          {tc("signIn")} <Icon name="arrow" className="h-5 w-5" />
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
        label={tc("newPassword")}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder={tc("passwordMinPlaceholder")}
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={72}
      />

      <PasswordField
        id="confirm"
        label={tc("repeatNewPassword")}
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        placeholder={tc("reenterPassword")}
        autoComplete="new-password"
        required
        minLength={10}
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
            {t("updating")}
          </>
        ) : (
          <>
            {t("setNew")} <Icon name="arrow" className="h-5 w-5" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-mute">
        {t("linkExpired")}{" "}
        <Link
          href="/forgot-password"
          className="font-bold text-brand hover:underline"
        >
          {t("requestNewOne")}
        </Link>
      </p>
    </form>
  );
}
