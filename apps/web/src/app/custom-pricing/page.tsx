"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { CustomPricingRequestForm } from "@/components/landing/CustomPricingRequestForm";
import { useAuth } from "@/lib/auth";

export default function CustomPricingPage() {
  const t = useTranslations("landing.customPricingRequest");
  const { accessToken: token, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !token) {
      router.replace("/login");
    }
  }, [ready, token, router]);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-32 sm:pt-36">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-semibold text-mute">
          <i className="h-2 w-2 rounded-full bg-sun" />
          {t("badge")}
        </span>
        <h1 className="mt-6 text-4xl font-bold leading-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-4 max-w-2xl text-mute">{t("subtitle")}</p>

        <CustomPricingRequestForm variant="public" />
      </main>
      <Footer />
    </>
  );
}
