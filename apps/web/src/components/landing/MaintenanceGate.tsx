"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { settingsApi } from "@/lib/api";

type PlatformSetting = { key: string; value: string };

const POLL_MS = 60_000;
const DISMISS_KEY = "lernia:maintenance-dismissed";

/**
 * Client-side maintenance notice for the marketing homepage. It lives in its
 * own client component because `page.tsx` stays a Server Component, and it
 * reads the public platform settings endpoint so anonymous visitors can see
 * the notice too.
 *
 * The notice is informational: visitors may acknowledge it and keep using the
 * site, and it returns if maintenance is still on in a later session.
 */
export function MaintenanceGate() {
  const t = useTranslations("landing");
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [dismissed, setDismissed] = useState(false);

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

          // A new maintenance window should show the notice again.
          if (next.maintenanceMode !== "true") {
            window.sessionStorage.removeItem(DISMISS_KEY);
            setDismissed(false);
          }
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

  useEffect(() => {
    if (window.sessionStorage.getItem(DISMISS_KEY) === "1") setDismissed(true);
  }, []);

  const dismiss = useCallback(() => {
    window.sessionStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  }, []);

  if (settings.maintenanceMode !== "true" || dismissed) return null;

  const message = settings.maintenanceMessage?.trim();
  const eta = settings.maintenanceEta?.trim();

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 sm:p-6">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="maintenance-title"
        aria-describedby="maintenance-description"
        className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_80px_-20px_rgba(15,23,42,0.55)]"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500" />

        <button
          type="button"
          onClick={dismiss}
          aria-label={t("maintenanceModalClose")}
          title={t("maintenanceModalClose")}
          className="absolute right-4 top-6 grid h-9 w-9 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </button>

        <div className="px-7 pb-7 pt-8 sm:px-9 sm:pb-9">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://cdn.lernialms.com/lernia-logo/1.png"
            alt="LerniaLMS"
            className="h-8 w-auto"
          />

          <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-700 ring-1 ring-inset ring-amber-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
            {t("maintenanceModalBadge")}
          </span>

          <h2
            id="maintenance-title"
            className="mt-3 text-2xl font-bold leading-snug text-slate-900 sm:text-[28px]"
          >
            {t("maintenanceModalTitle")}
          </h2>

          <p
            id="maintenance-description"
            className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base"
          >
            {message || t("maintenanceModalDescription")}
          </p>

          {eta ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 ring-1 ring-inset ring-slate-200">
              <span className="text-slate-500">{t("maintenanceModalEtaLabel")}:</span>
              {eta}
            </p>
          ) : null}

          <p className="mt-5 rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
            {t("maintenanceModalNote")}
          </p>

          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <a
              href="/contact"
              className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-600 underline-offset-4 transition hover:text-slate-900 hover:underline"
            >
              {t("maintenanceModalContact")}
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                <path
                  d="M4 12L12 4M12 4H6M12 4v6"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
            </a>
            <button
              type="button"
              onClick={dismiss}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2"
            >
              {t("maintenanceModalDismiss")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
