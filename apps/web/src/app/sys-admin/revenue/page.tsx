import type { Metadata } from "next";

import { SysAdminRevenuePage } from "@/components/dashboard/SysAdminPages";

export const metadata: Metadata = {
  title: "Superadmin dashboard",
};

export default function Page() {
  return <SysAdminRevenuePage />;
}
