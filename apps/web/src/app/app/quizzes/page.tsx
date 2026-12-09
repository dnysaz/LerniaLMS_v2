import type { Metadata } from "next";

import { AdminQuizzesPage } from "@/components/dashboard/AdminQuizzesPage";

export const metadata: Metadata = {
  title: "Kuis",
};

export default function Page() {
  return <AdminQuizzesPage />;
}
