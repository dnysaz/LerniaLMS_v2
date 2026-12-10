import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Pilih kata sandi baru",
  description:
    "Atur kata sandi LerniaLMS baru dari tautan reset Anda.",
};

export default async function ResetPasswordPage() {
  const t = await getTranslations("auth.page");
  const tc = await getTranslations("auth.common");

  return (
    <AuthLayout
      title={t("resetTitle")}
      description={t("resetSubtitle")}
      footer={
        <p>
          {tc("needHelp")}{" "}
          <a
            href="mailto:hello@lernialms.com"
            className="font-bold text-brand hover:underline"
          >
            {tc("contactUs")}
          </a>
          .
        </p>
      }
    >
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />}
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
