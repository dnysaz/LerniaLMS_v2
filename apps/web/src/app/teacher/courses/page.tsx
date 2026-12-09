import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AdminCoursesPage } from "@/components/dashboard/AdminCoursesPage";

export const metadata: Metadata = {
  title: "Kursus saya",
};

export default async function Page() {
  const t = await getTranslations("dashboard.pageHeaders");
  return (
    <AdminCoursesPage
      role="TEACHER"
      title={t("teacherCoursesTitle")}
      subtitle={t("teacherCoursesSubtitle")}
    />
  );
}
