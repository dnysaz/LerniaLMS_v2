import type { Metadata } from "next";

import { SchoolPortalPreviewPage } from "@/components/dashboard/SchoolPortalPreviewPage";

export const metadata: Metadata = {
  title: "Portal preview",
  robots: {
    index: false,
    follow: false,
  },
};

export default function Page() {
  return <SchoolPortalPreviewPage />;
}
