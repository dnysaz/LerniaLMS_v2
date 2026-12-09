import type { Metadata } from "next";

import { StudentAnnouncementsPage } from "@/components/dashboard/StudentPages";

export const metadata: Metadata = {
  title: "Dasbor siswa",
};

export default function Page() {
  return <StudentAnnouncementsPage />;
}
