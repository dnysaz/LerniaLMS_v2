import type { Metadata } from "next";

import { TeacherRecapPage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Rekap hasil siswa",
};

export default function Page() {
  return <TeacherRecapPage />;
}
