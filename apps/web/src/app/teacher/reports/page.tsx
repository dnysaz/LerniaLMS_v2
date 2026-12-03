import type { Metadata } from "next";

import { TeacherRecapPage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Student results recap",
};

export default function Page() {
  return <TeacherRecapPage />;
}
