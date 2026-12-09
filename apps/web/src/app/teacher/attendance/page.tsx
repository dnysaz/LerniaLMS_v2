import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AdminAttendancePage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Kehadiran",
};

export default async function Page() {
  const t = await getTranslations("dashboard.pageHeaders");
  return (
    <AdminAttendancePage
      role="TEACHER"
      title={t("teacherAttendanceTitle")}
      subtitle={t("teacherAttendanceSubtitle")}
    />
  );
}
