import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Daftarkan sekolah",
  description:
    "Buat akun sekolah di LerniaLMS dan mulai gratis untuk 10 siswa pertama.",
};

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
