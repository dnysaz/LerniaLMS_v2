import type { Metadata } from "next";

import { AdminPaymentsPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Payments · LerniaLMS",
};

export default function Page() {
  return <AdminPaymentsPage />;
}
