import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "My courses · LerniaLMS",
};

export default function Page() {
  redirect("/student/classes");
}
