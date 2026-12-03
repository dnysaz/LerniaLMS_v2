import type { Metadata } from "next";

import { AdminCoursesPage } from "@/components/dashboard/AdminCoursesPage";

export const metadata: Metadata = {
  title: "Curriculum · LerniaLMS",
};

export default function Page() {
  return (
    <AdminCoursesPage
      title="Curriculum"
      subtitle="Set the curriculum outline, upload the official PDF, and share reference materials with teachers."
    />
  );
}
