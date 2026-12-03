import type { Metadata } from "next";

import { AdminClassesPage } from "@/components/dashboard/AdminClassesPage";

export const metadata: Metadata = {
  title: "Classes · LerniaLMS",
};

export default function Page() {
  return <AdminClassesPage />;
}
