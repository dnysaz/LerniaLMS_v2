import type { Metadata } from "next";

import { LegalDocument } from "@/components/landing/LegalDocument";

export const metadata: Metadata = {
  title: "Syarat dan Ketentuan | LerniaLMS",
  description:
    "Ketentuan yang mengatur penggunaan LerniaLMS, termasuk akun, penggunaan yang dapat diterima, penagihan, kepemilikan konten, dan dukungan.",
};

export default function TermsPage() {
  return <LegalDocument namespace="landing.terms" />;
}
