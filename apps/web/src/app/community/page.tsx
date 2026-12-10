import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Icon } from "@/components/ui/Icon";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/community" },
  title: "Komunitas",
  description:
    "Bergabung dengan komunitas LerniaLMS untuk terhubung dengan pendidik, berbagi masukan, dan mempelajari praktik terbaik.",
};

const channels = ["discussions", "featureIdeas", "bestPractices"] as const;

const guidelines = [
  "respectful",
  "practicalContext",
  "privacy",
  "feedback",
] as const;

export default async function CommunityPage() {
  const t = await getTranslations("landing.community");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-44">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            {t("hero.subtitle")}
          </p>
        </div>

        <section className="mt-14 grid gap-6 md:grid-cols-3">
          {channels.map((channel) => (
            <div
              key={channel}
              className="rounded-2xl border border-line bg-surface p-6 text-center"
            >
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name="message-square" className="h-6 w-6" />
              </div>
              <h2 className="font-bold">{t(channel)}</h2>
              <p className="mt-2 text-sm text-mute">{t(`${channel}Desc`)}</p>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">{t("communityGuidelinesTitle")}</h2>
          <ul className="mt-4 space-y-3 text-mute">
            {guidelines.map((item) => (
              <li key={item}>{t(item)}</li>
            ))}
          </ul>
        </section>

        <section className="mt-16 rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8 text-center">
          <h2 className="text-2xl font-bold">{t("getInvolvedTitle")}</h2>
          <p className="mt-3 text-mute">{t("getInvolvedDescription")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <Link
              href="/contact"
              className="rounded-xl bg-brand px-6 py-3 font-bold text-onb hover:bg-brand/90"
            >
              {t("contact")}
            </Link>
            <Link
              href="/roadmap"
              className="rounded-xl border border-line bg-surface px-6 py-3 font-bold hover:bg-alt"
            >
              {t("roadmap")}
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
