import type { Metadata } from "next";

import { AdminCustomPricingPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Custom pricing code",
};

export default function AdminCustomPricingRoute() {
  return <AdminCustomPricingPage />;
}
