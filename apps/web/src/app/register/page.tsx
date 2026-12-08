import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { RegisterForm } from "@/components/auth/RegisterForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.page");

  return {
    title: t("registerTitle"),
    description: t("registerDescription"),
  };
}

export default async function RegisterPage() {
  const t = await getTranslations("auth.page");

  return (
    <AuthLayout
      title={t("registerHeading")}
      description={t("registerSubtitle")}
      footer={<p>{t("registerFooter")}</p>}
    >
      <RegisterForm />
    </AuthLayout>
  );
}
