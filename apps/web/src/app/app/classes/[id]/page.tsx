import type { Metadata } from "next";

import { ClassDayView } from "@/components/dashboard/ClassDayView";

export const metadata: Metadata = {
  title: "Class daily report · LerniaLMS",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ClassDayView
      role="ADMIN"
      classId={id}
      backHref="/app/classes"
      backLabel="Back to classes"
    />
  );
}
