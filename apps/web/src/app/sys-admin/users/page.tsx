import type { Metadata } from "next";

import { SysAdminUsersPage } from "@/components/dashboard/SysAdminPages";

export const metadata: Metadata = {
  title: "Superadmin dashboard",
};

export default function Page() {
  return <SysAdminUsersPage />;
}
