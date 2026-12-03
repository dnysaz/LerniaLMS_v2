import type { Metadata } from "next";

import { AdminAttendancePage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Attendance",
};

export default function Page() {
  return (
    <AdminAttendancePage
      role="TEACHER"
      title="Attendance"
      subtitle="Record and review student attendance for your classes."
    />
  );
}
