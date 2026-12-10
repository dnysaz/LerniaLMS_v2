import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/documentation" },
  title: "Dokumentasi",
  description:
    "Dokumentasi LerniaLMS: panduan penyiapan, panduan peran, pengelolaan kursus, asesmen, kehadiran, dan administrasi.",
};

const sections: { key: string; icon: IconName }[] = [
  { key: "admin", icon: "shield" },
  { key: "teacher", icon: "cap" },
  { key: "student", icon: "user" },
  { key: "concepts", icon: "book-open" },
];

const itemIndexes = ["0", "1", "2", "3", "4"] as const;

export default async function DocumentationPage() {
  const t = await getTranslations("landing.documentation");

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

        <section className="mt-14 grid gap-6 md:grid-cols-2">
          {sections.map((section) => (
            <div
              key={section.key}
              className="rounded-2xl border border-line bg-surface p-8"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={section.icon} className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold">
                {t(`sections.${section.key}.title`)}
              </h2>
              <ul className="mt-4 space-y-2 text-sm text-mute">
                {itemIndexes.map((index) => (
                  <li key={index} className="flex items-start gap-2">
                    <Icon
                      name="check"
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                    />
                    <span>{t(`sections.${section.key}.items.${index}`)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">{t("cta.title")}</h2>
          <p className="mt-3 text-mute">{t("cta.body")}</p>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link
              href="/help"
              className="rounded-xl bg-brand px-6 py-3 font-bold text-onb hover:bg-brand/90"
            >
              {t("cta.help")}
            </Link>
            <Link
              href="/contact"
              className="rounded-xl border border-line bg-surface px-6 py-3 font-bold hover:bg-alt"
            >
              {t("cta.contact")}
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
