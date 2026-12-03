import type { Metadata } from "next";

import { AdminAnnouncementsPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default function Page() {
  return <AdminAnnouncementsPage />;
}
