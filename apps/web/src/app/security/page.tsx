import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/security" },
  title: "Keamanan",
  description:
    "Pelajari praktik keamanan LerniaLMS, perlindungan data, pengamanan autentikasi, dan cara melaporkan kerentanan.",
};

const practices: { key: string; icon: IconName }[] = [
  { key: "encryption", icon: "lock" },
  { key: "auth", icon: "shield" },
  { key: "access", icon: "user" },
  { key: "hardening", icon: "server" },
  { key: "audit", icon: "file-text" },
  { key: "account", icon: "check-circle" },
];

export default async function SecurityPage() {
  const t = await getTranslations("landing.security");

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

        <section className="mt-14 grid gap-6 md:grid-cols-2">
          {practices.map((practice) => (
            <div
              key={practice.key}
              className="rounded-2xl border border-line bg-surface p-6"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={practice.icon} className="h-5 w-5" />
              </div>
              <h2 className="font-bold">{t(`practices.${practice.key}.title`)}</h2>
              <p className="mt-2 text-sm leading-relaxed text-mute">
                {t(`practices.${practice.key}.description`)}
              </p>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">{t("report.title")}</h2>
          <p className="mt-4 leading-relaxed text-mute">
            {t("report.before")}{" "}
            <a
              href="mailto:hello@lernialms.com"
              className="font-semibold text-brand hover:underline"
            >
              hello@lernialms.com
            </a>{" "}
            {t("report.after")}
          </p>
          <p className="mt-4 text-sm text-mute">{t("report.p2")}</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
