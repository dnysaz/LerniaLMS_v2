import type { Metadata } from "next";

import { AdminActivityLogPage } from "@/components/dashboard/AdminActivityLogPage";

export const metadata: Metadata = {
  title: "Activity log",
};

export default function Page() {
  return <AdminActivityLogPage />;
}
