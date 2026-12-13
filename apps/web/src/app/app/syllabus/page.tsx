import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AdminCoursesPage } from "@/components/dashboard/AdminCoursesPage";

export const metadata: Metadata = {
  title: "Silabus",
};

export default async function Page() {
  const t = await getTranslations("dashboard.pageHeaders");
  return (
    <AdminCoursesPage
      title={t("syllabusTitle")}
      subtitle={t("syllabusSubtitle")}
    />
  );
}
