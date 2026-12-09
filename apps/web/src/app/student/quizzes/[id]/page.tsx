import type { Metadata } from "next";

import { StudentQuizTakePage } from "@/components/dashboard/StudentPages";

export const metadata: Metadata = {
  title: "Kerjakan kuis",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentQuizTakePage quizId={id} />;
}
