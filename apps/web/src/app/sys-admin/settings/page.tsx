import type { Metadata } from "next";

import { SysAdminSettingsPage } from "@/components/dashboard/SysAdminPages";

export const metadata: Metadata = {
  title: "Superadmin dashboard",
};

export default function Page() {
  return <SysAdminSettingsPage />;
}
