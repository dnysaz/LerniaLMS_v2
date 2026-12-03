import type { Metadata } from "next";

import { SuperadminDashboard } from "@/components/dashboard/SuperadminDashboard";

export const metadata: Metadata = {
  title: "Superadmin dashboard",
};

export default function SysAdminPage() {
  return <SuperadminDashboard />;
}
