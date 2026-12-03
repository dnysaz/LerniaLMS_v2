import type { Metadata } from "next";

import { AdminInvoicePage } from "@/components/dashboard/AdminInvoicePage";

export const metadata: Metadata = {
  title: "Invoice · LerniaLMS",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminInvoicePage invoiceId={id} />;
}
