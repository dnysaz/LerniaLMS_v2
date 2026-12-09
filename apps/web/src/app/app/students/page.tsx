import type { Metadata } from "next";

import { AdminStudentsPage } from "@/components/dashboard/AdminStudentsPage";

export const metadata: Metadata = {
  title: "Siswa",
};

export default function Page() {
  return <AdminStudentsPage />;
}
