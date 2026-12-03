import type { Metadata } from "next";

import { AdminQuizDetailPage } from "@/components/dashboard/AdminQuizDetailPage";

export const metadata: Metadata = {
  title: "Quiz · LerniaLMS",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AdminQuizDetailPage
      quizId={id}
      role="TEACHER"
      basePath="/teacher/quizzes"
    />
  );
}
