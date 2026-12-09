import type { Metadata } from "next";

import { AdminClassesPage } from "@/components/dashboard/AdminClassesPage";

export const metadata: Metadata = {
  title: "Kelas",
};

export default function Page() {
  return <AdminClassesPage />;
}
