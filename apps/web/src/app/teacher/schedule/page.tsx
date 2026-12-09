import type { Metadata } from "next";

import { TeacherSchedulePage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Dasbor guru",
};

export default function Page() {
  return <TeacherSchedulePage />;
}
