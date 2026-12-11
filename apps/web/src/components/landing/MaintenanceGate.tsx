"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { settingsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";

type PlatformSetting = { key: string; value: string };

/**
 * Client-side maintenance notice for the marketing homepage. It lives in its
 * own client component because `/settings/platform` requires an authenticated
 * superadmin session, while `page.tsx` stays a Server Component.
 */
export function MaintenanceGate() {
  const t = useTranslations("landing");
  const { accessToken: token } = useAuth();
  const [maintenance, setMaintenance] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!token) {
      setMaintenance(false);
      return;
    }

    let cancelled = false;

    settingsApi
      .listPlatform(token)
      .then((res) => {
        if (cancelled) return;
        const items = (Array.isArray(res)
          ? res
          : ((res as { items?: PlatformSetting[] }).items ?? [])) as PlatformSetting[];
        const setting = items.find((item) => item.key === "maintenanceMode");
        setMaintenance(setting?.value === "true");
      })
      .catch(() => {
        if (!cancelled) setMaintenance(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!maintenance || dismissed) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/60">
      <div className="relative flex w-full max-w-2xl flex-col items-center gap-6 bg-white rounded-2xl p-8 shadow-2xl">
        <h2 className="text-2xl font-bold text-ink">{t("maintenanceModalTitle")}</h2>
        <p className="text-base text-mute">{t("maintenanceModalDescription")}</p>
        <p className="text-sm text-mute">{t("maintenanceHoldAPIs")}</p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="mt-4 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink"
        >
          {t("close")}
        </button>
      </div>
    </div>
  );
}
