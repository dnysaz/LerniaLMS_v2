import type { Metadata } from "next";

import { AdminStudentDetailPage } from "@/components/dashboard/AdminStudentDetailPage";

export const metadata: Metadata = {
  title: "Student profile · LerniaLMS",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminStudentDetailPage studentId={id} />;
}
