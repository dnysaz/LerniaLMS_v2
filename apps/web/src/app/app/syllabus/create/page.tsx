import type { Metadata } from "next";

import { AdminCoursesPage } from "@/components/dashboard/AdminCoursesPage";

export const metadata: Metadata = {
  title: "Tambah silabus",
};

export default function Page() {
  return <AdminCoursesPage mode="create" />;
}
