import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.page");

  return {
    title: t("resetTitle"),
    description: t("resetDescription"),
  };
}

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
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-alt" />}
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
