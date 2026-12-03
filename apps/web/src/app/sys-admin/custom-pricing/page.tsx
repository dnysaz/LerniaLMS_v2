import type { Metadata } from "next";

import { SysAdminCustomPricingPage } from "@/components/dashboard/SysAdminCustomPricing";

export const metadata: Metadata = {
  title: "Custom pricing requests",
};

export default function SysAdminCustomPricingRoute() {
  return <SysAdminCustomPricingPage />;
}
