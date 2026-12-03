import type { Metadata } from "next";

import { TeacherStudentsPage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Teacher dashboard",
};

export default function Page() {
  return <TeacherStudentsPage />;
}
