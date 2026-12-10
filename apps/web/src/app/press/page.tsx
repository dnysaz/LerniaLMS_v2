import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/press" },
  title: "Pers",
  description:
    "Sumber daya pers LerniaLMS, fakta perusahaan, dan informasi kontak media untuk jurnalis dan pembuat konten.",
};

const stats = [
  { value: "120+", labelKey: "institutions" },
  { value: "18.4K+", labelKey: "learners" },
  { value: "2024", labelKey: "founded" },
  { value: "99.9%", labelKey: "uptime" },
] as const;

export default async function PressPage() {
  const t = await getTranslations("landing.press");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            {t("hero.subtitle")}
          </p>
        </div>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">{t("overview.title")}</h2>
          <p className="mt-4 leading-relaxed text-mute">{t("overview.p1")}</p>
          <p className="mt-4 leading-relaxed text-mute">{t("overview.p2")}</p>
        </section>

        <section className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.labelKey}
              className="rounded-2xl border border-line bg-surface p-6 text-center"
            >
              <div className="text-3xl font-bold text-brand">{stat.value}</div>
              <div className="mt-2 text-sm text-mute">
                {t(`stats.${stat.labelKey}`)}
              </div>
            </div>
          ))}
        </section>
        <p className="mt-3 text-center text-xs text-mute">{t("sampleNote")}</p>

        <section className="mt-10 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">{t("media.title")}</h2>
          <p className="mt-4 text-mute">{t("media.body")}</p>
          <div className="mt-6 flex flex-col gap-3 text-sm">
            <a
              href="mailto:hello@lernialms.com"
              className="flex items-center gap-2 font-semibold text-brand hover:underline"
            >
              <Icon name="mail" className="h-4 w-4" /> hello@lernialms.com
            </a>
          </div>
        </section>

        <section className="mt-10 rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8">
          <h2 className="text-2xl font-bold">{t("brand.title")}</h2>
          <p className="mt-4 text-mute">
            {t("brand.bodyPrefix")}{" "}
            <a
              href="mailto:hello@lernialms.com"
              className="font-semibold text-brand hover:underline"
            >
              hello@lernialms.com
            </a>
            .
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
