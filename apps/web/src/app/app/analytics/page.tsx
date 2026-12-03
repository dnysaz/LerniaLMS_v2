import type { Metadata } from "next";

import { AdminAnalyticsPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default function Page() {
  return <AdminAnalyticsPage />;
}
