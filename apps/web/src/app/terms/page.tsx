import type { Metadata } from "next";

import { LegalDocument } from "@/components/landing/LegalDocument";

export const metadata: Metadata = {
  alternates: { canonical: "/terms" },
  title: "Syarat dan Ketentuan",
  description:
    "Ketentuan yang mengatur penggunaan LerniaLMS, termasuk akun, penggunaan yang dapat diterima, penagihan, kepemilikan konten, dan dukungan.",
};

export default function TermsPage() {
  return <LegalDocument namespace="landing.terms" />;
}
