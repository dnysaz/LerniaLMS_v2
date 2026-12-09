import type { Metadata } from "next";

import { StudentDashboard } from "@/components/dashboard/StudentDashboard";

export const metadata: Metadata = {
  title: "Dasbor siswa",
};

export default function StudentPage() {
  return <StudentDashboard />;
}
