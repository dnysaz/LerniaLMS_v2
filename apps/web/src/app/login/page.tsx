import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.page");

  return {
    title: t("loginTitle"),
    description: t("loginDescription"),
  };
}

export default async function LoginPage() {
  const t = await getTranslations("auth.page");
  const tc = await getTranslations("auth.common");

  return (
    <AuthLayout
      title={t("loginHeading")}
      description={t("loginSubtitle")}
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
        fallback={<div className="h-80 animate-pulse rounded-2xl bg-alt" />}
      >
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
