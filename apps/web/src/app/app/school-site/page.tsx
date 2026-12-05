import type { Metadata } from "next";

import { SchoolBrandingPage } from "@/components/dashboard/SchoolBrandingPage";

export const metadata: Metadata = {
  title: "School portal",
};

export default function Page() {
  return <SchoolBrandingPage />;
}