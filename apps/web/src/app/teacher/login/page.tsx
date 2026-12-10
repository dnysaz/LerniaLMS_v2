import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Masuk guru",
  description:
    "Masuk ke portal pembelajaran sekolah Anda sebagai guru.",
};

export default async function TeacherLoginPage() {
  const t = await getTranslations("auth.page");
  const tc = await getTranslations("auth.common");

  return (
    <AuthLayout
      title={t("teacherHeading")}
      description={t("subtitleShared")}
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
        fallback={<div className="h-80 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />}
      >
        <LoginForm mode="tenant" roleHint="TEACHER" />
      </Suspense>
    </AuthLayout>
  );
}
