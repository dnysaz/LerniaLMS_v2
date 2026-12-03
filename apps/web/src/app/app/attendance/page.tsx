import type { Metadata } from "next";

import { AdminAttendancePage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default function Page() {
  return (
    <AdminAttendancePage
      title="Attendance monitoring"
      subtitle="Review attendance recorded by teachers, correct mistakes, and remove invalid records."
    />
  );
}
