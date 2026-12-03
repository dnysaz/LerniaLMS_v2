import type { Metadata } from "next";

import { AdminStudentsPage } from "@/components/dashboard/AdminStudentsPage";

export const metadata: Metadata = {
  title: "Students · LerniaLMS",
};

export default function Page() {
  return <AdminStudentsPage />;
}
