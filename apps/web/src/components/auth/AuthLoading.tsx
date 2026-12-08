"use client";

import { useTranslations } from "next-intl";

import { Icon } from "@/components/ui/Icon";

export function AuthLoading() {
  const t = useTranslations("auth.session");

  return (
    <div className="band b-hero flex min-h-dvh flex-col items-center justify-center gap-4 px-6">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-onb">
        <Icon name="cap" className="h-5 w-5" />
      </span>
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-brand"
      />
      <p className="text-sm font-semibold text-mute">{t("checking")}</p>
    </div>
  );
}
