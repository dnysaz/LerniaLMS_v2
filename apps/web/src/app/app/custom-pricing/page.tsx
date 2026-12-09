import type { Metadata } from "next";

import { AdminCustomPricingPage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Kode harga khusus",
};

export default function AdminCustomPricingRoute() {
  return <AdminCustomPricingPage />;
}
