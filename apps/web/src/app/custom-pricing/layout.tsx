import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

// The page itself is a client component, so its metadata lives here.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.customPricingRequest");

  return {
    title: { absolute: t("meta") },
    description: t("subtitle"),
    alternates: { canonical: "/custom-pricing" },
  };
}

export default function CustomPricingLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}</>;
}
