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
    const t = await getTranslations("landing.about");
    return t("meta.title");
  })(),
  description: await (async () => {
    const t = await getTranslations("landing.about");
    return t("meta.description");
  })(),
};

export default async function AboutPage() {
  const t = await getTranslations("landing.about");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mt-6 text-lg text-mute">
            {t("hero.subtitle")}
          </p>
        </div>

        <div className="mt-16 space-y-16">
          <section>
            <h2 className="text-3xl font-bold">{t("mission.title")}</h2>
            <p className="mt-6 text-lg leading-relaxed text-mute">
              {t("mission.description")}
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("story.title")}</h2>
            <div className="mt-6 space-y-6">
              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="mb-4 inline-block rounded-lg bg-brand/10 px-3 py-1 text-sm font-bold text-brand">
                  {t("story.year1")}
                </div>
                <p className="leading-relaxed text-mute">
                  {t("story.description1")}
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="mb-4 inline-block rounded-lg bg-brand/10 px-3 py-1 text-sm font-bold text-brand">
                  {t("story.year2")}
                </div>
                <p className="leading-relaxed text-mute">
                  {t("story.description2")}
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="mb-4 inline-block rounded-lg bg-brand/10 px-3 py-1 text-sm font-bold text-brand">
                  {t("story.year3")}
                </div>
                <p className="leading-relaxed text-mute">
                  {t("story.description3")}
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("values.title")}</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <Icon name="users" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">{t("values.educationFirst")}</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  {t("values.educationDescription")}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-green-500/10 text-green-600">
                  <Icon name="zap" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">{t("values.simplicity")}</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  {t("values.simplicityDescription")}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600">
                  <Icon name="globe" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">{t("values.accessibility")}</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  {t("values.accessibilityDescription")}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                  <Icon name="shield" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">{t("values.trustSecurity")}</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  {t("values.trustSecurityDescription")}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600">
                  <Icon name="heart" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">{t("values.customerSuccess")}</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  {t("values.customerSuccessDescription")}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-pink-500/10 text-pink-600">
                  <Icon name="trending-up" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">{t("values.innovation")}</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  {t("values.innovationDescription")}
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("numbers.title")}</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center">
                <div className="text-4xl font-bold">{t("numbers.institutions")}</div>
                <div className="mt-2 text-sm font-semibold text-mute">{t("numbers.institutionsLabel")}</div>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center">
                <div className="text-4xl font-bold">{t("numbers.courses")}</div>
                <div className="mt-2 text-sm font-semibold text-mute">{t("numbers.coursesLabel")}</div>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center">
                <div className="text-4xl font-bold">{t("numbers.students")}</div>
                <div className="mt-2 text-sm font-semibold text-mute">{t("numbers.studentsLabel")}</div>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center">
                <div className="text-4xl font-bold">{t("numbers.uptime")}</div>
                <div className="mt-2 text-sm font-semibold text-mute">{t("numbers.uptimeLabel")}</div>
              </div>
            </div>
            <p className="mt-4 text-center text-xs text-mute">
              {t("numbers.disclaimer")}
            </p>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10 text-center">
            <h2 className="text-3xl font-bold">{t("join.title")}</h2>
            <p className="mt-4 text-lg text-mute">
              {t("join.description")}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="rounded-xl bg-brand px-8 py-4 font-bold text-onb transition-colors hover:bg-brand/90">
                {t("join.cta")}
              </Link>
              <Link
                href="/contact"
                className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt">
                {t("contact.cta")}
              </Link>
              <Link
                href="/careers"
                className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt">
                {t("careers.cta")}
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
