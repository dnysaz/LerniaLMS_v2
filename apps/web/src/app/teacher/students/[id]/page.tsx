import type { Metadata } from "next";

import { AdminStudentDetailPage } from "@/components/dashboard/AdminStudentDetailPage";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = {
  title: "Profil siswa",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RequireAuth role="TEACHER">
      <AdminStudentDetailPage
        studentId={id}
        readOnly
        backHref="/teacher/students"
      />
    </RequireAuth>
  );
}
