import type { Metadata } from "next";

import { NotificationsPage } from "@/components/dashboard/NotificationsPage";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Notifications · LerniaLMS",
};

export default function Page() {
  return <NotificationsPage />;
}
