import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Lupa kata sandi",
  description:
    "Minta tautan reset kata sandi LerniaLMS lewat email dan pilih kata sandi baru.",
};

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth.page");
  const tc = await getTranslations("auth.common");

  return (
    <AuthLayout
      title={t("forgotHeading")}
      description={t("forgotSubtitle")}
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
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
