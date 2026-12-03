import type { Metadata } from "next";

import { AdminProfilePage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Institution profile",
};

export default function Page() {
  return <AdminProfilePage />;
}
