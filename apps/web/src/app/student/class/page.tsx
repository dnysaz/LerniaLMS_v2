import type { Metadata } from "next";

import { ClassDayView } from "@/components/dashboard/ClassDayView";

export const metadata: Metadata = {
  title: "Class activity · LerniaLMS",
};

export default function Page() {
  return (
    <ClassDayView
      role="STUDENT"
      backHref="/student"
      backLabel="Back to overview"
    />
  );
}
