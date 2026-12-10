import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/careers" },
  title: "Karier",
  description:
    "Bergabung dengan LerniaLMS dan bantu membangun alat pembelajaran yang sederhana dan mudah diakses untuk sekolah, universitas, dan pusat pelatihan.",
};

const values = [
  { key: "meaningfulImpact", icon: "heart", tone: "bg-brand/10 text-brand" },
  { key: "earlyStage", icon: "zap", tone: "bg-purple-500/10 text-purple-600" },
  { key: "greatCulture", icon: "users", tone: "bg-green-500/10 text-green-600" },
  {
    key: "careerGrowth",
    icon: "trending-up",
    tone: "bg-blue-500/10 text-blue-600",
  },
] as const;

const benefits = [
  { key: "competitiveSalary", icon: "dollar-sign" },
  { key: "healthCoverage", icon: "heart" },
  { key: "remoteFirst", icon: "home" },
  { key: "unlimitedPTO", icon: "calendar" },
  { key: "learningBudget", icon: "book" },
  { key: "equipmentBudget", icon: "coffee" },
] as const;

const roles = [
  {
    key: "seniorFullStack",
    tags: ["engineering", "remote", "fullTime"],
  },
  {
    key: "productDesigner",
    tags: ["design", "remote", "fullTime"],
  },
  {
    key: "customerSuccess",
    tags: ["remote", "fullTime"],
  },
  {
    key: "devOps",
    tags: ["engineering", "remote", "fullTime"],
  },
] as const;

export default async function CareersPage() {
  const t = await getTranslations("landing.careers");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-44">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mt-6 text-lg text-mute">{t("hero.subtitle")}</p>
        </div>

        <div className="mt-16 space-y-16">
          <section>
            <h2 className="text-3xl font-bold">{t("values.title")}</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {values.map((value) => (
                <div
                  key={value.key}
                  className="rounded-2xl border border-line bg-surface p-6"
                >
                  <div
                    className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${value.tone}`}
                  >
                    <Icon name={value.icon} className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold">{t(value.key)}</h3>
                  <p className="mt-2 text-sm text-mute">
                    {t(`${value.key}Description`)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("benefits.title")}</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {benefits.map((benefit) => (
                <div
                  key={benefit.key}
                  className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4"
                >
                  <Icon name={benefit.icon} className="mt-1 h-5 w-5 text-brand" />
                  <div>
                    <h4 className="font-bold">{t(`benefits.${benefit.key}`)}</h4>
                    <p className="text-sm text-mute">
                      {t(`benefits.${benefit.key}Description`)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("roles.title")}</h2>
            <p className="mt-3 text-mute">{t("roles.description")}</p>
            <div className="mt-8 space-y-4">
              {roles.map((role) => (
                <div
                  key={role.key}
                  className="rounded-2xl border border-line bg-surface p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-bold">
                        {t(`roles.${role.key}`)}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                        {role.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-alt px-3 py-1"
                          >
                            {t(`roles.${tag}`)}
                          </span>
                        ))}
                      </div>
                      <p className="mt-3 text-sm text-mute">
                        {t(`roles.${role.key}Description`)}
                      </p>
                    </div>
                    <a
                      href={`mailto:hello@lernialms.com?subject=${t(`roles.${role.key}`)}`}
                      className="whitespace-nowrap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
                    >
                      {t("roles.applyNow")}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10">
            <h2 className="text-2xl font-bold">{t("roles.dontSee")}</h2>
            <p className="mt-4 text-mute">{t("roles.dontSeeDescription")}</p>
            <div className="mt-6 flex flex-wrap gap-4">
              <a
                href={`mailto:hello@lernialms.com?subject=${t("roles.sendApplication")}`}
                className="rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                {t("roles.sendApplication")}
              </a>
              <Link
                href={t("roles.about")}
                className="rounded-xl border border-line bg-surface px-6 py-3 font-bold transition-colors hover:bg-alt"
              >
                {t("roles.learnMore")}
              </Link>
            </div>
          </section>

          <section className="text-center text-sm text-mute">
            <p>{t("roles.equalOpportunity.statement")}</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
