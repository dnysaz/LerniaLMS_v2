import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Halaman tidak ditemukan",
};

export default async function InfoPage() {
  const t = await getTranslations("landing.slug.notFound");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32 text-center">
        <h1 className="f text-3xl font-bold">{t("title")}</h1>
        <Link href="/" className="mt-4 inline-block text-brand hover:underline">
          {t("back")}
        </Link>
      </main>
      <Footer />
    </>
  );
}
