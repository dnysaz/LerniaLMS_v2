import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { VerifyEmailForm } from "@/components/auth/VerifyEmailForm";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Konfirmasi email",
  description:
    "Konfirmasi alamat email yang terhubung ke akun LerniaLMS Anda.",
};

export default async function VerifyEmailPage() {
  const t = await getTranslations("auth.page");

  return (
    <AuthLayout title={t("verifyHeading")} description={t("verifySubtitle")}>
      <Suspense
        fallback={<div className="h-32 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />}
      >
        <VerifyEmailForm />
      </Suspense>
    </AuthLayout>
  );
}
