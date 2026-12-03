import type { Metadata } from "next";

import { AdminQuizzesPage } from "@/components/dashboard/AdminQuizzesPage";

export const metadata: Metadata = {
  title: "Quizzes & assignments · LerniaLMS",
};

export default function Page() {
  return (
    <AdminQuizzesPage
      role="TEACHER"
      basePath="/teacher/quizzes"
      title="Quizzes & assignments"
      subtitle="Create quizzes and assignments for your courses, build questions, and manage deadlines."
    />
  );
}
