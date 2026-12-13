"use client";

import { useEffect, useState } from "react";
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

// Remember the last warning for this page load only, so moving between
// dashboard pages does not repeat the same toast and a reload clears it.
let shownMessage: string | null = null;

export function EmailDeliveryBanner() {
  const t = useTranslations("shell.email");
  const { accessToken } = useAuth();
  const toast = useToast();
  const [checked, setChecked] = useState(false);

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
        if (status.configured && !failing) {
          shownMessage = null;
          return;
        }
        const message = failing
          ? t("failing", { error: status.lastError ?? "" })
          : t("paused", { message: status.message || t("fallback") });
        if (shownMessage !== message) {
          shownMessage = message;
          toast.warning(message, 8000);
        }
      })
      .catch(() => {
        // A failed status check does not mean email is off. Stay silent so a
        // network blip or a token refresh does not show a false warning.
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
