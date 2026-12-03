import type { Metadata } from "next";

import { AdminSettingsPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Admin settings",
};

export default function Page() {
  return <AdminSettingsPage />;
}
