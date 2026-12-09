import type { Metadata } from "next";

import { AdminDashboard } from "@/components/dashboard/AdminDashboard";

export const metadata: Metadata = {
  title: "Dasbor admin",
};

export default function AdminPage() {
  return <AdminDashboard />;
}
