import type { Metadata } from "next";

import { StudentProfilePage } from "@/components/dashboard/StudentPages";

export const metadata: Metadata = {
  title: "Student dashboard",
};

export default function Page() {
  return <StudentProfilePage />;
}
