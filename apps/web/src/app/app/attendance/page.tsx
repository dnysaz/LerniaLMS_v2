import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AdminAttendancePage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Dasbor admin",
};

export default async function Page() {
  const t = await getTranslations("dashboard.pageHeaders");
  return (
    <AdminAttendancePage
      title={t("attendanceTitle")}
      subtitle={t("attendanceSubtitle")}
    />
  );
}
