"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";

import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { Icon } from "@/components/ui/Icon";
import { authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Blank blocking page shown inside the dashboards when a signed-in account
 * has not confirmed its email yet (e.g. right after registration, before
 * login starts rejecting unverified accounts). The only way forward is
 * confirming the email from the inbox; resend and sign-out stay available
 * so the user is never stuck.
 */
export function EmailVerificationGate() {
  const t = useTranslations("auth.verifyGate");
  const { user, accessToken, logout, updateUser } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">(
    "idle",
  );
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleResend() {
    setState("sending");

    try {
      const result = await authApi.resendVerification(accessToken);

      if (result.alreadyVerified && accessToken) {
        // Confirmed in the meantime (e.g. another tab): refresh the
        // profile so the gate lifts without a manual reload.
        updateUser(await authApi.me(accessToken));
        return;
      }

      setState("sent");
    } catch {
      setState("failed");
    }
  }

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await logout();
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center bg-bg px-6">
      <div className="absolute right-4 top-4">
        <LocaleSwitcher />
      </div>

      <section className="w-full max-w-md text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand/10 text-brand">
          <Icon name="mail" className="h-8 w-8" />
        </div>

        <h1 className="mt-6 text-2xl font-bold text-ink">{t("title")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-mute">
          {t("body", { email: user?.email ?? "" })}
        </p>

        {state === "sent" ? (
          <p
            role="status"
            className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
          >
            {t("sent")}
          </p>
        ) : state === "failed" ? (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
          >
            {t("failed")}
          </p>
        ) : null}

        <button
          type="button"
          onClick={handleResend}
          disabled={state === "sending" || loggingOut}
          className="btn btn-p mt-6 w-full disabled:cursor-not-allowed disabled:opacity-60"
        >
          {state === "sending" ? t("sending") : t("resend")}
        </button>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut || state === "sending"}
          className="mt-4 text-sm font-semibold text-mute transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          {t("logout")}
        </button>
      </section>
    </main>
  );
}
