import type { Metadata } from "next";

import { AdminTeachersPage } from "@/components/dashboard/AdminTeachersPage";

export const metadata: Metadata = {
  title: "Teachers · LerniaLMS",
};

export default function Page() {
  return <AdminTeachersPage />;
}
