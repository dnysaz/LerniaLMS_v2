import type { Metadata } from "next";

import { TeacherAnalyticsPage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Dasbor guru",
};

export default function Page() {
  return <TeacherAnalyticsPage />;
}
