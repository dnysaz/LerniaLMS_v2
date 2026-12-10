"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  SchoolLandingView,
  type PublicSchoolProfile,
} from "@/components/landing/SchoolLanding";
import { Icon } from "@/components/ui/Icon";
import { readSchoolPortalPreview } from "@/lib/schoolPortalPreview";
import { Skeleton } from "@/components/ui/Skeleton";

type PreviewStatus = "loading" | "ready" | "empty";

export function SchoolPortalPreviewPage() {
  const t = useTranslations("dashboard.preview");
  const [school, setSchool] = useState<PublicSchoolProfile | null>(null);
  const [status, setStatus] = useState<PreviewStatus>("loading");

  useEffect(() => {
    const draft = readSchoolPortalPreview();
    if (!draft) {
      setStatus("empty");
      return;
    }

    setSchool({
      slug: draft.slug || "school",
      name: draft.name || "School name",
      title: draft.title || null,
      description: draft.description || null,
      logoUrl: draft.logoUrl,
      heroBgUrl: draft.heroBgUrl,
      themeColor: draft.themeColor,
      heroText: draft.heroText || null,
      footerText: draft.footerText || null,
      contactEmail: draft.email || null,
      contactPhone: draft.phone || null,
      address: draft.address || null,
    });
    setStatus("ready");
  }, []);

  if (status === "loading") {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-6" aria-busy="true">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </main>
    );
  }

  if (status === "empty" || !school) {
    return (
      <main className="band b-hero grid min-h-dvh place-items-center px-6 text-center">
        <div className="panel mx-auto max-w-md rounded-3xl p-10">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand text-onb">
            <Icon name="globe" className="h-6 w-6" />
          </span>
          <h1 className="f mt-6 text-2xl font-bold">{t("nothingToPreviewYet")}</h1>
          <p className="mt-2 text-sm text-mute">{t("openTheSchoolPortalEditorAdjust")}</p>
          <Link href="/app/school-site" className="btn btn-p mt-6">{t("backToEditor")}</Link>
        </div>
      </main>
    );
  }

  return (
    <>
      <div
        onClickCapture={(event) => {
          const target = event.target as HTMLElement | null;
          if (target?.closest("a")) {
            event.preventDefault();
          }
        }}
      >
        <SchoolLandingView school={school} />
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full border border-line bg-surface/95 px-3 py-2 shadow-lg backdrop-blur">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-alt px-2.5 py-1 text-[11px] font-bold text-mute">
            <i className="h-2 w-2 rounded-full bg-sun" />{t("draftPreview")}</span>
          <span className="hidden text-[11px] text-mute sm:inline">{t("resizeTheWindowToTestMobile")}</span>
          <Link
            href="/app/school-site"
            className="btn btn-o inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <Icon name="arrow" className="h-3.5 w-3.5 rotate-180" />{t("backToEditor")}</Link>
        </div>
      </div>
    </>
  );
}
