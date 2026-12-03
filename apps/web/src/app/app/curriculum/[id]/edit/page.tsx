import type { Metadata } from "next";

import { AdminCoursesPage } from "@/components/dashboard/AdminCoursesPage";

export const metadata: Metadata = {
  title: "Edit curriculum · LerniaLMS",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminCoursesPage mode="edit" courseId={id} />;
}
