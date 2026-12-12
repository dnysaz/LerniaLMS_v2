"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";

import { PasswordField, TextField } from "@/components/auth/Fields";
import { useLocalePreference } from "@/components/i18n/I18nProvider";
import { Icon } from "@/components/ui/Icon";
import { ApiError, authApi, ensureCsrfToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { redirectAfterAuth } from "@/lib/redirect";

const PORTAL_DOMAIN = (
  process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "lernialms.com"
).replace(/^www\./, "");

export function RegisterForm() {
  const router = useRouter();
  const { user, ready, accessToken, register } = useAuth();
  const { locale } = useLocalePreference();
  const t = useTranslations("auth.register");
  const tc = useTranslations("auth.common");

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
  const [subdomainInfo, setSubdomainInfo] = useState<{
    slug: string;
    baseSlug: string;
    available: boolean;
  } | null>(null);
  const [checkingSubdomain, setCheckingSubdomain] = useState(false);

  useEffect(() => {
    if (ready && user && !createdEmail) {
      redirectAfterAuth(user.role, null, router);
    }
  }, [ready, user, createdEmail, router]);

  // Live subdomain preview: the school name becomes the portal subdomain,
  // so show whether that exact address is still available while typing.
  useEffect(() => {
    const name = schoolName.trim();

    if (name.length < 2) {
      setSubdomainInfo(null);
      setCheckingSubdomain(false);
      return;
    }

    setCheckingSubdomain(true);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const info = await authApi.checkSubdomain(name);
        if (!cancelled) {
          setSubdomainInfo(info);
        }
      } catch {
        if (!cancelled) {
          setSubdomainInfo(null);
        }
      } finally {
        if (!cancelled) {
          setCheckingSubdomain(false);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [schoolName]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError(tc("passwordMismatch"));
      return;
    }

    setSubmitting(true);

    try {
      const created = await register({
        schoolName: schoolName.trim(),
        name: name.trim(),
        email: email.trim(),
        password,
        preferredLocale: locale,
      });
      setVerificationPending(created.verificationEmailPending === true);
      setCreatedEmail(created.user.email);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t("registrationFailed"),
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
          ? t("alreadyConfirmed")
          : result.sent
            ? t("resent")
            : t("notDelivered"),
      );
    } catch (caught) {
      setResendNote(
        caught instanceof ApiError
          ? caught.message
          : t("resendFailed"),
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
            {t("created")}
          </p>
          <div className="mt-1 flex items-center gap-1">
            <p className="break-all font-normal">
              {verificationPending
                ? t("createdPending", { email: createdEmail })
                : t("createdSent", { email: createdEmail })}
            </p>
            <CopyEmailButton email={createdEmail} />
          </div>
          {user?.schoolSlug ? (
            <p className="mt-2 break-all font-bold text-brand">
              {t("portalReady", {
                url: `${user.schoolSlug}.${PORTAL_DOMAIN}`,
              })}
            </p>
          ) : null}
        </div>

        {resendNote ? (
          <p className="text-xs text-mute">{resendNote}</p>
        ) : null}

        <button
          type="button"
          onClick={() => user && redirectAfterAuth(user.role, null, router)}
          className="btn btn-p w-full"
        >
          {t("continueDashboard")} <Icon name="arrow" className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={handleResendVerification}
          disabled={resending}
          className="btn btn-o w-full disabled:cursor-not-allowed disabled:opacity-60"
        >
          {resending ? tc("sending") : t("resendEmail")}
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

        <div>
          <TextField
            id="schoolName"
            label={t("schoolName")}
            value={schoolName}
            onChange={(event) => setSchoolName(event.target.value)}
            placeholder={t("schoolNamePlaceholder")}
            autoComplete="organization"
            required
            minLength={2}
            maxLength={120}
          />
          {subdomainInfo ? (
            <p
              className={`mt-1.5 flex items-center gap-1.5 break-all text-xs font-semibold ${
                subdomainInfo.available
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              <Icon
                name={subdomainInfo.available ? "check" : "shield"}
                className="h-3.5 w-3.5 shrink-0"
              />
              {subdomainInfo.available
                ? t("subdomainAvailable", {
                    url: `${subdomainInfo.slug}.${PORTAL_DOMAIN}`,
                  })
                : t("subdomainTaken", {
                    url: `${subdomainInfo.baseSlug}.${PORTAL_DOMAIN}`,
                    suggested: `${subdomainInfo.slug}.${PORTAL_DOMAIN}`,
                  })}
            </p>
          ) : checkingSubdomain ? (
            <p className="mt-1.5 text-xs text-mute">
              {t("checkingSubdomain")}
            </p>
          ) : null}
        </div>

        <TextField
          id="name"
          label={t("adminName")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("adminNamePlaceholder")}
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
        />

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

        <PasswordField
          id="password"
          label={tc("password")}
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
          label={tc("repeatPassword")}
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
              {t("creating")}
            </>
          ) : (
            <>
              {t("create")} <Icon name="arrow" className="h-5 w-5" />
            </>
          )}
        </button>
      </form>

      <p className="mt-5 text-sm text-mute">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-bold text-brand hover:underline">
          {t("signIn")}
        </Link>
      </p>
    </>
  );
}
