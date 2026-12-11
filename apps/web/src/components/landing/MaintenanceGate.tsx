"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { settingsApi } from "@/lib/api";

type PlatformSetting = { key: string; value: string };

const POLL_MS = 60_000;

/**
 * Client-side maintenance notice for the marketing homepage. It lives in its
 * own client component because `page.tsx` stays a Server Component, and it
 * reads the public platform settings endpoint so anonymous visitors can see
 * the notice too.
 */
export function MaintenanceGate() {
  const t = useTranslations("landing");
  const [settings, setSettings] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;

    const load = () => {
      settingsApi
        .publicPlatform()
        .then((res) => {
          if (cancelled) return;
          const items = Array.isArray(res)
            ? res
            : ((res as { items?: PlatformSetting[] }).items ?? []);
          const next: Record<string, string> = {};
          (items as PlatformSetting[]).forEach((item) => {
            next[item.key] = item.value;
          });
          setSettings(next);
        })
        .catch(() => {
          // Keep the last known state when the request fails.
        });
    };

    load();
    const timer = window.setInterval(load, POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (settings.maintenanceMode !== "true") return null;

  const message = settings.maintenanceMessage?.trim();
  const eta = settings.maintenanceEta?.trim();

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-ink/70 p-4 backdrop-blur-sm sm:p-6">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="maintenance-title"
        aria-describedby="maintenance-description"
        className="w-full max-w-3xl rounded-3xl border border-line bg-white p-8 shadow-2xl sm:p-12"
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-700">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
          {t("maintenanceModalBadge")}
        </span>
        <h2
          id="maintenance-title"
          className="mt-5 text-3xl font-bold leading-tight text-ink sm:text-4xl"
        >
          {t("maintenanceModalTitle")}
        </h2>
        <p
          id="maintenance-description"
          className="mt-4 text-base leading-relaxed text-mute sm:text-lg"
        >
          {message || t("maintenanceModalDescription")}
        </p>
        {eta ? (
          <p className="mt-4 text-sm font-semibold text-ink">
            {t("maintenanceModalEtaLabel")}: {eta}
          </p>
        ) : null}
        <p className="mt-6 rounded-2xl bg-surface px-5 py-4 text-sm leading-relaxed text-mute">
          {t("maintenanceModalNote")}
        </p>
      </div>
    </div>
  );
}
