import type { Metadata } from "next";

import { TeacherGradingPage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Dasbor guru",
};

export default function Page() {
  return <TeacherGradingPage />;
}
