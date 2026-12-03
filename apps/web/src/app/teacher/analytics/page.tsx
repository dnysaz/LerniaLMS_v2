import type { Metadata } from "next";

import { TeacherAnalyticsPage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Teacher dashboard",
};

export default function Page() {
  return <TeacherAnalyticsPage />;
}
