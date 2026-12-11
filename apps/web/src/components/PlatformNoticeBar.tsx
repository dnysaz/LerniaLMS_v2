"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { usePlatformSettings } from "@/lib/usePlatformSettings";

/**
 * The thin information strip above the navigation bar (homepage) and above the
 * dashboard header.
 *
 * - Normally it shows the editable "still in development" notice, which the
 *   superadmin can switch off from Platform settings.
 * - While maintenance mode is on, it always shows the maintenance information
 *   instead, even after the visitor dismissed the maintenance dialog, so the
 *   condition stays visible.
 */
export function PlatformNoticeBar() {
  const t = useTranslations("landing.header");
  const n = useTranslations("landing.notice");
  const locale = useLocale();
  const settings = usePlatformSettings();

  const maintenance = settings.maintenanceMode === "true";
  const bannerEnabled = settings.noticeBannerEnabled !== "false";
  if (!maintenance && !bannerEnabled) return null;

  const custom = (
    locale === "id" ? settings.noticeBannerTextId : settings.noticeBannerTextEn
  )?.trim();
  const message = maintenance
    ? settings.maintenanceMessage?.trim() || n("maintenanceText")
    : custom || t("banner");
  const eta = maintenance ? settings.maintenanceEta?.trim() : "";

  return (
    <div
      className={
        maintenance
          ? "w-full bg-amber-400 px-4 py-2 text-center text-xs font-semibold text-black shadow-sm sm:text-sm"
          : "w-full bg-yellow-400 px-4 py-2 text-center text-xs font-semibold text-black shadow-sm sm:text-sm"
      }
    >
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
        <span>{message}</span>
        {eta ? (
          <span className="whitespace-nowrap font-bold">
            {n("maintenanceEta", { eta })}
          </span>
        ) : null}
        <Link
          href="/contact"
          className="whitespace-nowrap font-bold underline underline-offset-2 hover:no-underline"
        >
          {t("contact")}
        </Link>
      </div>
    </div>
  );
}
