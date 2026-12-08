import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

export const metadata: Metadata = {
  title: await (async () => {
    const t = await getTranslations("landing.careers");
    return t("meta.title");
  })(),
  description: await (async () => {
    const t = await getTranslations("landing.careers");
    return t("meta.description");
  })(),
};

export default async function CareersPage() {
  const t = await getTranslations("landing.careers");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mt-6 text-lg text-mute">
            {t("careers.subtitle")}
          </p>
        </div>

        <div className="mt-16 space-y-16">
          <section>
            <h2 className="text-3xl font-bold">{t("values.title")}</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <Icon name="heart" className="h-5 w-5" />
                </div>
                <h3 className="font-bold">{t("careers.meaningfulImpact")}</h3>
                <p className="mt-2 text-sm text-mute">
                  {t("careers.meaningfulImpactDescription")}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600">
                  <Icon name="zap" className="h-5 w-5" />
                </div>
                <h3 className="font-bold">{t("careers.earlyStage")}</h3>
                <p className="mt-2 text-sm text-mute">
                  {t("careers.earlyStageDescription")}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-green-500/10 text-green-600">
                  <Icon name="users" className="h-5 w-5" />
                </div>
                <h3 className="font-bold">{t("careers.greatCulture")}</h3>
                <p className="mt-2 text-sm text-mute">
                  {t("careers.greatCultureDescription")}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                  <Icon name="trending-up" className="h-5 w-5" />
                </div>
                <h3 className="font-bold">{t("careers.careerGrowth")}</h3>
                <p className="mt-2 text-sm text-mute">
                  {t("careers.careerGrowthDescription")}
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("benefits.title")}</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="dollar-sign" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">{t("benefits.competitiveSalary")}</h4>
                  <p className="text-sm text-mute">{t("benefits.competitiveSalaryDescription")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="heart" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">{t("benefits.healthCoverage")}</h4>
                  <p className="text-sm text-mute">{t("benefits.healthCoverageDescription")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="home" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">{t("benefits.remoteFirst")}</h4>
                  <p className="text-sm text-mute">{t("benefits.remoteFirstDescription")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="calendar" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">{t("benefits.unlimitedPTO")}</h4>
                  <p className="text-sm text-mute">{t("benefits.unlimitedPTODescription")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="book" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">{t("benefits.learningBudget")}</h4>
                  <p className="text-sm text-mute">{t("benefits.learningBudgetDescription")}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="coffee" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">{t("benefits.equipmentBudget")}</h4>
                  <p className="text-sm text-mute">{t("benefits.equipmentBudgetDescription")}</p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("roles.title")}</h2>
            <p className="mt-3 text-mute">
              {t("roles.description")}
            </p>
            <div className="mt-8 space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">{t("roles.seniorFullStack")}</h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.engineering")}</span>
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.remote")}</span>
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.fullTime")}</span>
                    </div>
                    <p className="mt-3 text-sm text-mute">
                      {t("roles.seniorFullStackDescription")}
                    </p>
                  </div>
                  <a
                    href={`mailto:hello@lernialms.com?subject=${t("roles.applySenior")}`}
                    className="whitespace-nowrap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90">
                    {t("roles.applyNow")}
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">{t("roles.productDesigner")}</h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.design")}</span>
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.remote")}</span>
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.fullTime")}</span>
                    </div>
                    <p className="mt-3 text-sm text-mute">
                      {t("roles.productDesignerDescription")}
                    </p>
                  </div>
                  <a
                    href={`mailto:hello@lernialms.com?subject=${t("roles.applyProduct")}`}
                    className="whitespace-nowrap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90">
                    {t("roles.applyNow")}
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">{t("roles.customerSuccess")}</h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.customerSuccess")}</span>
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.remote")}</span>
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.fullTime")}</span>
                    </div>
                    <p className="mt-3 text-sm text-mute">
                      {t("roles.customerSuccessDescription")}
                    </p>
                  </div>
                  <a
                    href={`mailto:hello@lernialms.com?subject=${t("roles.applyCs")}`}
                    className="whitespace-nowrap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90">
                    {t("roles.applyNow")}
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">{t("roles.devOps")}</h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.engineering")}</span>
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.remote")}</span>
                      <span className="rounded-full bg-alt px-3 py-1">{t("roles.fullTime")}</span>
                    </div>
                    <p className="mt-3 text-sm text-mute">
                      {t("roles.devOpsDescription")}
                    </p>
                  </div>
                  <a
                    href={`mailto:hello@lernialms.com?subject=${t("roles.applyDevOps")}`}
                    className="whitespace-nap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90">
                    {t("roles.applyNow")}
                  </a>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10">
            <h2 className="text-2xl font-bold">{t("dontSee.title")}</h2>
            <p className="mt-4 text-mute">
              {t("dontSee.description")}
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <a
                href={`mailto:hello@lernialms.com?subject=${t("dontSee.generalApplication")}`}
                className="rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90">
                {t("dontSee.sendApplication")}
              </a>
              <Link
                href="/about"
                className="rounded-xl border border-line bg-surface px-6 py-3 font-bold transition-colors hover:bg-alt">
                {t("learnMore.about")}
              </Link>
            </div>
          </section>

          <section className="text-center text-sm text-mute">
            <p>{t("equalOpportunity.statement")}</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
