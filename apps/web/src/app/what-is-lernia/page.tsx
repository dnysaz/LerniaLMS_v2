import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/what-is-lernia" },
  title: { absolute: "Apa itu LerniaLMS? | Sistem Manajemen Pembelajaran" },
  description:
    "LerniaLMS adalah sistem manajemen pembelajaran lengkap untuk sekolah, universitas, dan lembaga pelatihan dalam mengelola kursus, tugas, nilai, dan kehadiran.",
};

const features = [
  "courses",
  "assessments",
  "attendance",
  "grades",
  "communication",
  "analytics",
] as const;

const audiences = ["schools", "universities", "training", "online"] as const;

export default async function WhatIsLerniaPage() {
  const t = await getTranslations("landing.whatIs");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mt-6 text-lg text-mute">{t("hero.subtitle")}</p>
        </div>

        <div className="mt-16 space-y-12">
          <section>
            <h2 className="text-2xl font-bold">{t("overview.title")}</h2>
            <p className="mt-4 leading-relaxed text-mute">{t("overview.p1")}</p>
            <p className="mt-4 leading-relaxed text-mute">{t("overview.p2")}</p>
          </section>

          <section>
            <h2 className="text-2xl font-bold">{t("features.title")}</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {features.map((feature) => (
                <div
                  key={feature}
                  className="rounded-2xl border border-line bg-surface p-6"
                >
                  <h3 className="font-bold">
                    {t(`features.items.${feature}.title`)}
                  </h3>
                  <p className="mt-2 text-sm text-mute">
                    {t(`features.items.${feature}.description`)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold">{t("who.title")}</h2>
            <div className="mt-6 space-y-4">
              {audiences.map((audience) => (
                <div
                  key={audience}
                  className="rounded-2xl border border-line bg-surface p-6"
                >
                  <h3 className="font-bold">
                    {t(`who.items.${audience}.title`)}
                  </h3>
                  <p className="mt-2 text-sm text-mute">
                    {t(`who.items.${audience}.description`)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold">{t("stack.title")}</h2>
            <p className="mt-4 leading-relaxed text-mute">{t("stack.p1")}</p>
            <p className="mt-4 leading-relaxed text-mute">{t("stack.p2")}</p>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8 text-center">
            <h2 className="text-2xl font-bold">{t("cta.title")}</h2>
            <p className="mt-4 text-mute">{t("cta.body")}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                {t("cta.start")}
              </Link>
              <Link
                href="/price"
                className="rounded-xl border border-line bg-surface px-6 py-3 font-bold transition-colors hover:bg-alt"
              >
                {t("cta.pricing")}
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
