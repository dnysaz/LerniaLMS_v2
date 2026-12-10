import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Cta } from "@/components/landing/Cta";
import { Faq } from "@/components/landing/Faq";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { Pricing } from "@/components/landing/Pricing";

export const metadata: Metadata = {
  alternates: { canonical: "/price" },
  title: "Harga",
  description:
    "Harga LerniaLMS per siswa per bulan dengan paket Gratis, Basic, Premium, dan Pro. Semakin banyak siswanya, semakin murah biaya per siswa.",
};

export default async function PricePage() {
  const t = await getTranslations("landing.price");

  return (
    <>
      <LandingEffects />
      <Header />
      <main>
        <section className="band b-pricing">
          <div className="wrap mx-auto max-w-[1600px] px-6 pb-4 pt-36 sm:pt-44 lg:px-14">
            <span className="rv inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-semibold text-mute">
              <i className="h-2 w-2 rounded-full bg-sun" />
              {t("hero.badge")}
            </span>
            <h1 className="rv mt-6 max-w-3xl text-4xl font-bold leading-[1.05] sm:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="rv mt-5 max-w-xl text-lg text-mute">
              {t("hero.subtitle")}
            </p>
          </div>
        </section>

        <Pricing showIntro={false} />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </>
  );
}
