import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/help" },
  title: "Pusat Bantuan",
  description:
    "Temukan jawaban, panduan, dan sumber dukungan untuk menggunakan LerniaLMS. Dapatkan bantuan untuk akun, kursus, tugas, kehadiran, dan lainnya.",
};

const categories: { key: string; icon: IconName; href: string }[] = [
  { key: "gettingStarted", icon: "user", href: "#getting-started" },
  { key: "courses", icon: "book", href: "/documentation" },
  { key: "quizzes", icon: "quiz", href: "/documentation" },
  { key: "attendance", icon: "users", href: "/documentation" },
  { key: "security", icon: "shield", href: "/security" },
  { key: "billing", icon: "file-text", href: "/price" },
];

const faqs = ["q1", "q2", "q3", "q4", "q5", "q6"] as const;

export default async function HelpPage() {
  const t = await getTranslations("landing.help");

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

        <section className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.key}
              href={category.href}
              className="rounded-2xl border border-line bg-surface p-6 transition-shadow hover:shadow-lg"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={category.icon} className="h-5 w-5" />
              </div>
              <h2 className="font-bold">
                {t(`categories.${category.key}.title`)}
              </h2>
              <p className="mt-2 text-sm text-mute">
                {t(`categories.${category.key}.description`)}
              </p>
            </Link>
          ))}
        </section>

        <section id="getting-started" className="mt-16">
          <h2 className="text-2xl font-bold">{t("faq.title")}</h2>
          <div className="mt-6 space-y-4">
            {faqs.map((faq) => (
              <details
                key={faq}
                className="rounded-2xl border border-line bg-surface p-6"
              >
                <summary className="cursor-pointer font-bold">
                  {t(`faq.items.${faq}.question`)}
                </summary>
                <p className="mt-3 leading-relaxed text-mute">
                  {t(`faq.items.${faq}.answer`)}
                </p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-16 rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8 text-center">
          <h2 className="text-2xl font-bold">{t("cta.title")}</h2>
          <p className="mt-3 text-mute">{t("cta.body")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <a
              href="mailto:hello@lernialms.com"
              className="rounded-xl bg-brand px-6 py-3 font-bold text-onb hover:bg-brand/90"
            >
              {t("cta.email")}
            </a>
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
