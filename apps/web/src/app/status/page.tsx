import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/status" },
  title: "Status Sistem",
  description:
    "Status operasional terkini layanan LerniaLMS, termasuk aplikasi web, API, autentikasi, dan penyimpanan file.",
};

const serviceKeys = [
  "web",
  "api",
  "auth",
  "storage",
  "email",
  "database",
] as const;

export default async function StatusPage() {
  const t = await getTranslations("landing.status");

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

        <section className="mt-14 rounded-2xl border border-green-500/20 bg-green-500/5 p-6 text-center">
          <div className="inline-flex items-center gap-2 font-bold text-green-600">
            <Icon name="check-circle" className="h-5 w-5" />
            {t("banner.all")}
          </div>
          <p className="mt-2 text-sm text-mute">{t("banner.none")}</p>
        </section>

        <section className="mt-8 space-y-4">
          {serviceKeys.map((key) => (
            <div
              key={key}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5"
            >
              <div>
                <p className="font-bold">{t(`services.${key}.name`)}</p>
                <p className="text-sm text-mute">{t(`services.${key}.note`)}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-3 py-1 text-xs font-bold text-green-600">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                {t("operational")}
              </span>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">{t("history.title")}</h2>
          <p className="mt-3 text-mute">{t("history.none")}</p>
          <p className="mt-6 text-sm text-mute">
            {t("history.contactPrefix")}{" "}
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
