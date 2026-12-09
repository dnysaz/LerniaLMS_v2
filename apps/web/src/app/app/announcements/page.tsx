import type { Metadata } from "next";

import { AdminAnnouncementsPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Dasbor admin",
};

export default function Page() {
  return <AdminAnnouncementsPage />;
}
