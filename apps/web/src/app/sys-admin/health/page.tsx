import type { Metadata } from "next";

import { SysAdminHealthPage } from "@/components/dashboard/SysAdminPages";

export const metadata: Metadata = {
  title: "Superadmin dashboard",
};

export default function Page() {
  return <SysAdminHealthPage />;
}
