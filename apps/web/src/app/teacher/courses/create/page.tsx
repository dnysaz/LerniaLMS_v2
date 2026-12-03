import type { Metadata } from "next";

import { AdminCoursesPage } from "@/components/dashboard/AdminCoursesPage";

export const metadata: Metadata = {
  title: "Add course · LerniaLMS",
};

export default function Page() {
  return (
    <AdminCoursesPage
      role="TEACHER"
      title="My courses"
      subtitle="Add your teaching materials to the curriculum assigned by your admin."
      mode="create"
    />
  );
}
