import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/partners" },
  title: "Mitra",
  description:
    "Bermitra dengan LerniaLMS untuk menghadirkan pengalaman belajar yang lebih baik. Jelajahi peluang integrasi, reseller, dan kemitraan strategis.",
};

const partnerTypes: { key: string; icon: IconName }[] = [
  { key: "reseller", icon: "briefcase" },
  { key: "integration", icon: "globe" },
  { key: "education", icon: "school" },
  { key: "strategic", icon: "handshake" },
];

const whyKeys = ["0", "1", "2", "3", "4", "5"] as const;

export default async function PartnersPage() {
  const t = await getTranslations("landing.partners");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            {t("hero.subtitle")}
          </p>
        </div>

        <section className="mt-16 grid gap-6 md:grid-cols-2">
          {partnerTypes.map((partner) => (
            <div
              key={partner.key}
              className="rounded-2xl border border-line bg-surface p-8"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={partner.icon} className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold">
                {t(`types.${partner.key}.title`)}
              </h2>
              <p className="mt-2 leading-relaxed text-mute">
                {t(`types.${partner.key}.description`)}
              </p>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-3xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10">
          <h2 className="text-2xl font-bold">{t("why.title")}</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {whyKeys.map((key) => (
              <li key={key} className="flex items-start gap-3 text-mute">
                <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <span>{t(`why.items.${key}`)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16 text-center">
          <h2 className="text-3xl font-bold">{t("become.title")}</h2>
          <p className="mx-auto mt-4 max-w-xl text-mute">{t("become.body")}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <a
              href="mailto:hello@lernialms.com?subject=Partnership%20Inquiry"
              className="rounded-xl bg-brand px-8 py-4 font-bold text-onb transition-colors hover:bg-brand/90"
            >
              {t("become.contact")}
            </a>
            <Link
              href="/contact"
              className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt"
            >
              {t("become.general")}
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
