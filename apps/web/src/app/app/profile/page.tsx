import type { Metadata } from "next";

import { AdminProfilePage } from "@/components/dashboard/AdminPages";

export const metadata: Metadata = {
  title: "Profil institusi",
};

export default function Page() {
  return <AdminProfilePage />;
}
