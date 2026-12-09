import type { Metadata } from "next";

import { SchoolPortalPreviewPage } from "@/components/dashboard/SchoolPortalPreviewPage";

export const metadata: Metadata = {
  title: "Pratinjau portal",
  robots: {
    index: false,
    follow: false,
  },
};

export default function Page() {
  return <SchoolPortalPreviewPage />;
}
