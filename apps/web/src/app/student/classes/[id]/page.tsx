import type { Metadata } from "next";

import { StudentClassWorkspace } from "@/components/dashboard/StudentClassHub";

export const metadata: Metadata = {
  title: "Class workspace · LerniaLMS",
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  return <StudentClassWorkspace classId={id} initialTab={tab} />;
}
