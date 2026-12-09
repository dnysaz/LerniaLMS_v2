import type { Metadata } from "next";

import { StudentGradesPage } from "@/components/dashboard/StudentPages";

export const metadata: Metadata = {
  title: "Dasbor siswa",
};

export default function Page() {
  return <StudentGradesPage />;
}
