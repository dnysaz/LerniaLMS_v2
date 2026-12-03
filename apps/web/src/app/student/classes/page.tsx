import type { Metadata } from "next";

import { StudentClassesPage } from "@/components/dashboard/StudentClassHub";

export const metadata: Metadata = {
  title: "My classes · LerniaLMS",
};

export default function Page() {
  return <StudentClassesPage />;
}
