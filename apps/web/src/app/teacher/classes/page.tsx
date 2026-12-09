import type { Metadata } from "next";

import { TeacherClassesPage } from "@/components/dashboard/TeacherClassesPage";

export const metadata: Metadata = {
  title: "Kelas",
};

export default function Page() {
  return <TeacherClassesPage />;
}
