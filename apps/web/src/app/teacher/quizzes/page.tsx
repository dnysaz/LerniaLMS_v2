import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AdminQuizzesPage } from "@/components/dashboard/AdminQuizzesPage";

export const metadata: Metadata = {
  title: "Kuis & tugas",
};

export default async function Page() {
  const t = await getTranslations("dashboard.pageHeaders");
  return (
    <AdminQuizzesPage
      role="TEACHER"
      basePath="/teacher/quizzes"
      title={t("teacherQuizzesTitle")}
      subtitle={t("teacherQuizzesSubtitle")}
    />
  );
}
