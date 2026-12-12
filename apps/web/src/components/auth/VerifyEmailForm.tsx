"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { Icon } from "@/components/ui/Icon";
import { ApiError, authApi, ensureCsrfToken } from "@/lib/api";

type State =
  | { status: "loading" }
  | { status: "success"; email: string }
  | { status: "error"; message: string };

export function VerifyEmailForm() {
  const t = useTranslations("auth.verify");
  const tc = useTranslations("auth.common");
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [state, setState] = useState<State>(
    token
      ? { status: "loading" }
      : {
          status: "error",
          message: t("missingToken"),
        },
  );
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) {
      return;
    }

    started.current = true;
    let cancelled = false;

    (async () => {
      try {
        const csrf = await ensureCsrfToken();
        const result = await authApi.verifyEmail(token, csrf);

        if (!cancelled) {
          setState({ status: "success", email: result.email });
        }
      } catch (caught) {
        if (!cancelled) {
          setState({
            status: "error",
            message:
              caught instanceof ApiError
                ? caught.message
                : t("failed"),
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  if (state.status === "loading") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-line bg-alt px-4 py-4 text-sm font-medium text-mute">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
        {t("confirming")}
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          <p className="flex items-center gap-2 font-bold">
            <Icon name="check" className="h-4 w-4" />
            {t("confirmed")}
          </p>
          <div className="mt-1 flex items-center gap-1">
            <p className="break-all font-normal">
              {t("nowVerified", { email: state.email })}
            </p>
            <CopyEmailButton email={state.email} />
          </div>
        </div>
        <Link href="/login" className="btn btn-p w-full">
          {tc("signIn")} <Icon name="arrow" className="h-5 w-5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        role="alert"
        className="flex gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
      >
        <span className="mt-0.5 h-4 w-4 shrink-0">
          <Icon name="shield" className="h-4 w-4" />
        </span>
        {state.message}
      </div>
      <Link href="/login" className="btn btn-o w-full">
        {tc("backSignIn")}
      </Link>
    </div>
  );
}
