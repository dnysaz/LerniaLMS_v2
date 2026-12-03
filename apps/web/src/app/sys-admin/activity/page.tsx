import type { Metadata } from "next";

import { SysAdminActivityPage } from "@/components/dashboard/SysAdminPages";

export const metadata: Metadata = {
  title: "Superadmin dashboard",
};

export default function Page() {
  return <SysAdminActivityPage />;
}
