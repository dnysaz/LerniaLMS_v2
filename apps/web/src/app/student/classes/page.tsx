import type { Metadata } from "next";

import { StudentClassesPage } from "@/components/dashboard/StudentClassHub";

export const metadata: Metadata = {
  title: "Kelas saya",
};

export default function Page() {
  return <StudentClassesPage />;
}
