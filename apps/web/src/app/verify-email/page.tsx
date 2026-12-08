import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { VerifyEmailForm } from "@/components/auth/VerifyEmailForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.page");

  return {
    title: t("verifyTitle"),
    description: t("verifyDescription"),
  };
}

export default async function VerifyEmailPage() {
  const t = await getTranslations("auth.page");

  return (
    <AuthLayout title={t("verifyHeading")} description={t("verifySubtitle")}>
      <Suspense
        fallback={<div className="h-32 animate-pulse rounded-2xl bg-alt" />}
      >
        <VerifyEmailForm />
      </Suspense>
    </AuthLayout>
  );
}
