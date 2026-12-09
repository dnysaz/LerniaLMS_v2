import type { Metadata } from "next";

import { LegalDocument } from "@/components/landing/LegalDocument";

export const metadata: Metadata = {
  title: "Kebijakan Privasi | LerniaLMS",
  description:
    "Bagaimana LerniaLMS mengumpulkan, menggunakan, membagikan, dan melindungi data pribadi, serta hak yang tersedia bagi pengguna dan institusi.",
};

export default function PrivacyPage() {
  return <LegalDocument namespace="landing.privacy" />;
}
