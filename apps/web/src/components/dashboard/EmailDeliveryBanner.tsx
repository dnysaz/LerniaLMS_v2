"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { usersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";

type EmailStatus = {
  configured: boolean;
  provider: string | null;
  message: string;
  lastError: string | null;
};

export function EmailDeliveryBanner() {
  const t = useTranslations("shell.email");
  const { accessToken } = useAuth();
  const toast = useToast();
  const [checked, setChecked] = useState(false);
  const shownRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    if (!accessToken) {
      setChecked(true);
      return;
    }

    usersApi
      .emailStatus(accessToken)
      .then((response) => {
        if (!active) return;
        const status = response as EmailStatus;
        const failing = status.configured && Boolean(status.lastError);
        if (status.configured && !failing) return;
        const message = failing
          ? t("failing", { error: status.lastError ?? "" })
          : t("paused", { message: status.message || t("fallback") });
        // Avoid spamming the same toast repeatedly across re-renders/navigations in-session
        if (shownRef.current !== message) {
          shownRef.current = message;
          toast.warning(message, 8000);
        }
      })
      .catch(() => {
        if (!active) return;
        const message = t("paused", { message: t("fallback") });
        if (shownRef.current !== message) {
          shownRef.current = message;
          toast.warning(message, 8000);
        }
      })
      .finally(() => {
        if (active) setChecked(true);
      });

    return () => {
      active = false;
    };
  }, [accessToken, toast, t]);

  if (!checked) return null;
  // Render nothing inline — notifications appear as top-right toasts.
  return null;
}
