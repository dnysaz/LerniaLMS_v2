import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Kursus saya",
};

export default function Page() {
  redirect("/student/classes");
}
