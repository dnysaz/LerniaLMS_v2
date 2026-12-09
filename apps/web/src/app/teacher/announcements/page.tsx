import type { Metadata } from "next";

import { TeacherAnnouncementsPage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Dasbor guru",
};

export default function Page() {
  return <TeacherAnnouncementsPage />;
}
