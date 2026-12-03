import type { Metadata } from "next";

import { StudentSchedulePage } from "@/components/dashboard/StudentPages";

export const metadata: Metadata = {
  title: "Student dashboard",
};

export default function Page() {
  return <StudentSchedulePage />;
}
