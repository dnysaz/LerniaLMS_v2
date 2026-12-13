import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/about" },
  title: { absolute: "Tentang LerniaLMS | Misi & Kisah Kami" },
  description:
    "Pelajari tentang LerniaLMS, misi kami mentransformasi pendidikan melalui teknologi, dan tim yang membangun masa depan manajemen pembelajaran.",
};

const values = [
  { key: "education", icon: "users", tone: "bg-brand/10 text-brand" },
  { key: "simplicity", icon: "zap", tone: "bg-green-500/10 text-green-600" },
  { key: "accessibility", icon: "globe", tone: "bg-purple-500/10 text-purple-600" },
  { key: "trust", icon: "shield", tone: "bg-blue-500/10 text-blue-600" },
  { key: "customerSuccess", icon: "heart", tone: "bg-orange-500/10 text-orange-600" },
  { key: "innovation", icon: "trending-up", tone: "bg-pink-500/10 text-pink-600" },
] as const;

/**
 * Founders. The photo is the public LinkedIn photo, fetched through
 * unavatar.io at request time by the browser, so when either founder
 * changes the photo on LinkedIn the About page shows the new one.
 */
const founders = [
  {
    key: "diantari",
    photo: "https://unavatar.io/linkedin/diantarikd",
    linkedin: "https://www.linkedin.com/in/diantarikd/",
  },
  {
    key: "dana",
    photo: "https://unavatar.io/linkedin/ketut-dana",
    linkedin: "https://www.linkedin.com/in/ketut-dana/",
  },
] as const;

const numbers = [
  { label: "institutions", value: "institutionsValue" },
  { label: "learners", value: "learnersValue" },
  { label: "uptime", value: "uptimeValue" },
  { label: "support", value: "supportValue" },
] as const;

export default async function AboutPage() {
  const t = await getTranslations("landing.about");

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
            <h2 className="text-3xl font-bold">{t("mission.title")}</h2>
            <p className="mt-6 text-lg leading-relaxed text-mute">
              {t("mission.p1")}
            </p>
            <p className="mt-4 text-lg leading-relaxed text-mute">
              {t("mission.p2")}
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("story.title")}</h2>
            <div className="mt-6 space-y-6">
              {(["y2024", "y2025", "y2026"] as const).map((year) => (
                <div
                  key={year}
                  className="rounded-2xl border border-line bg-surface p-8"
                >
                  <div className="mb-4 inline-block rounded-lg bg-brand/10 px-3 py-1 text-sm font-bold text-brand">
                    {t(`story.${year}.tag`)}
                  </div>
                  <p className="leading-relaxed text-mute">
                    {t(`story.${year}.body`)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("founders.title")}</h2>
            <p className="mt-6 text-lg leading-relaxed text-mute">
              {t("founders.subtitle")}
            </p>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {founders.map((founder) => (
                <article
                  key={founder.key}
                  className="flex flex-col rounded-2xl border border-line bg-surface p-8"
                >
                  <img
                    src={founder.photo}
                    alt={t(`founders.${founder.key}.name`)}
                    width={96}
                    height={96}
                    loading="lazy"
                    className="h-24 w-24 rounded-full object-cover ring-2 ring-brand/20"
                  />
                  <h3 className="mt-5 text-xl font-bold">
                    {t(`founders.${founder.key}.name`)}
                  </h3>
                  <p className="mt-1 text-sm font-bold text-brand">
                    {t(`founders.${founder.key}.role`)}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-mute">
                    {t(`founders.${founder.key}.bio`)}
                  </p>
                  <ul className="mt-4 space-y-2 text-sm leading-relaxed text-mute">
                    <li>- {t(`founders.${founder.key}.point1`)}</li>
                    <li>- {t(`founders.${founder.key}.point2`)}</li>
                  </ul>
                  <a
                    href={founder.linkedin}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-brand hover:underline"
                  >
                    {t("founders.linkedin")}
                    <Icon name="arrow" className="h-4 w-4" />
                  </a>
                </article>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("values.title")}</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {values.map((value) => (
                <div
                  key={value.key}
                  className="rounded-2xl border border-line bg-surface p-6"
                >
                  <div
                    className={`mb-3 flex h-12 w-12 items-center justify-center rounded-xl ${value.tone}`}
                  >
                    <Icon name={value.icon} className="h-6 w-6" />
                  </div>
                  <h3 className="text-xl font-bold">
                    {t(`values.${value.key}.title`)}
                  </h3>
                  <p className="mt-2 leading-relaxed text-mute">
                    {t(`values.${value.key}.description`)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">{t("numbers.title")}</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {numbers.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center"
                >
                  <div className="text-4xl font-bold">
                    {t(`numbers.${item.value}`)}
                  </div>
                  <div className="mt-2 text-sm font-semibold text-mute">
                    {t(`numbers.${item.label}`)}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-center text-xs text-mute">
              {t("numbers.sampleNote")}
            </p>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10 text-center">
            <h2 className="text-3xl font-bold">{t("join.title")}</h2>
            <p className="mt-4 text-lg text-mute">{t("join.body")}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="rounded-xl bg-brand px-8 py-4 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                {t("join.getStarted")}
              </Link>
              <Link
                href="/contact"
                className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt"
              >
                {t("join.contact")}
              </Link>
              <Link
                href="/careers"
                className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt"
              >
                {t("join.careers")}
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
