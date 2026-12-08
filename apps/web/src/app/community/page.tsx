import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Icon } from "@/components/ui/Icon";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

export const metadata: Metadata = {
  title: await (async () => {
    const t = await getTranslations("landing.community");
    return t("meta.title");
  })(),
  description: await (async () => {
    const t = await getTranslations("landing.community");
    return t("meta.description");
  })(),
};

export default async function CommunityPage() {
  const t = await getTranslations("landing.community");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            {t("community.subtitle")}
          </p>
        </div>

        <section className="mt-14 grid gap-6 md:grid-cols-3">
          {[
            { title: "discussions", desc: "Ask questions, share tips, and learn from other institutions using LerniaLMS." },
            { title: "featureIdeas", desc: "Suggest improvements and vote on features that matter to your workflow." },
            { title: "bestPractices", desc: "Discover practical guides for courses, attendance, grading, and engagement." },
          ].map((c) => (
            <div key={c.title} className="rounded-2xl border border-line bg-surface p-6 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name="message-square" className="h-6 w-6" />
              </div>
              <h2 className="font-bold">{t(`community.${c.title}`)}</h2>
              <p className="mt-2 text-sm text-mute">{t(`community.${c.title}Desc`) || c.desc}</p>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">{t("communityGuidelines.title")}</h2>
          <ul className="mt-4 space-y-3 text-mute">
            <li>{t("communityGuidelines.respectful")}</li>
            <li>{t("communityGuidelines.practicalContext")}</li>
            <li>{t("communityGuidelines.privacy")}</li>
            <li>{t("communityGuidelines.feedback")}</li>
          </ul>
        </section>

        <section className="mt-16 rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8 text-center">
          <h2 className="text-2xl font-bold">{t("getInvolved.title")}</h2>
          <p className="mt-3 text-mute">{t("getInvolved.description")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <Link href="/contact" className="rounded-xl bg-brand px-6 py-3 font-bold text-onb hover:bg-brand/90">{t("getInvolved.contact")}</Link>
            <Link href="/roadmap" className="rounded-xl border border-line bg-surface px-6 py-3 font-bold hover:bg-alt">{t("getInvolved.roadmap")}</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

const communityGuidelines = [
  "Be respectful and constructive - we're here to help each other.",
  "Share practical context when asking for help (role, goal, what you tried).",
  "Protect privacy - never share student personal data or credentials.",
  "Give feedback clearly and focus on the problem to solve.",
]

const getInvolved = [
  "Have feedback or want to connect? Reach out and help shape LerniaLMS.",
  "Contact Us",
  "See Roadmap",
]
