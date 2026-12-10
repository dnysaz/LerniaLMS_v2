import type { Metadata } from "next";

import { AdminCustomPricingPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Custom pricing request",
};

export default function Page() {
  return <AdminCustomPricingPage />;
}
