import type { Metadata } from "next";

import { TeacherSchedulePage } from "@/components/dashboard/TeacherPages";

export const metadata: Metadata = {
  title: "Teacher dashboard",
};

export default function Page() {
  return <TeacherSchedulePage />;
}
