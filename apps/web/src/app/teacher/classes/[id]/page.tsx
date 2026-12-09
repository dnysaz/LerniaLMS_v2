import type { Metadata } from "next";

import { TeacherClassWorkspace } from "@/components/dashboard/TeacherClassWorkspace";

export const metadata: Metadata = {
  title: "Ruang kerja kelas",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TeacherClassWorkspace classId={id} />;
}
