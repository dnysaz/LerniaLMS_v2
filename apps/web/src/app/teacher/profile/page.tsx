import type { Metadata } from "next";

import { TeacherProfilePage } from "@/components/dashboard/TeacherProfilePage";

export const metadata: Metadata = {
  title: "Dasbor guru",
};

export default function Page() {
  return <TeacherProfilePage />;
}
