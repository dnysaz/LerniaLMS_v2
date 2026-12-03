import type { Metadata } from "next";

import { StudentCourseDetailPage } from "@/components/dashboard/StudentPages";

export const metadata: Metadata = {
  title: "Course",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentCourseDetailPage courseId={id} />;
}
