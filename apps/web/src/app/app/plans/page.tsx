import type { Metadata } from "next";

import { AdminPlanPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default function Page() {
  return <AdminPlanPage />;
}
