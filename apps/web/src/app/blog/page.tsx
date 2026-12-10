import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/blog" },
  title: "Blog",
  description:
    "Pembaruan produk, catatan keamanan, dan panduan praktis menjalankan kelas dengan LerniaLMS.",
};

const posts = [
  {
    tag: "product",
    title: "Introducing PWA Install and Mobile Zoom Improvements",
    date: "December 4, 2026",
    excerpt:
      "LerniaLMS can now be installed as a Progressive Web App for a faster, app-like experience on mobile. We also improved mobile form usability with proper zoom handling.",
  },
  {
    tag: "security",
    title: "Strengthening Account Security: CSRF, Rate Limits, and Lockout",
    date: "December 4, 2026",
    excerpt:
      "We rolled out important security hardening including CSRF protection on state-changing endpoints, stricter rate limiting, IDOR-safe queries, and account lockout after failed logins.",
  },
  {
    tag: "bestPractices",
    title: "How to Run Attendance Efficiently with LerniaLMS",
    date: "November 20, 2026",
    excerpt:
      "A practical guide for teachers and admins to set up class sessions, record attendance quickly, and export reliable reports for stakeholders.",
  },
  {
    tag: "education",
    title: "Designing Quizzes That Actually Measure Understanding",
    date: "November 10, 2026",
    excerpt:
      "Tips for creating assessments with varied question types, clear rubrics, and timely feedback to improve student learning outcomes.",
  },
] as const;

export default async function BlogPage() {
  const t = await getTranslations("landing.blog");
  const tc = await getTranslations("landing.contact");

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

        <section className="mt-14 space-y-6">
          {posts.map((p) => (
            <article
              key={p.title}
              className="rounded-2xl border border-line bg-surface p-8"
            >
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span className="rounded-full bg-brand/10 px-3 py-1 text-brand">
                  {t(`tag.${p.tag}`)}
                </span>
                <span className="text-mute">{p.date}</span>
              </div>
              <h2 className="mt-4 text-2xl font-bold">{p.title}</h2>
              <p className="mt-3 leading-relaxed text-mute">{p.excerpt}</p>
            </article>
          ))}
        </section>

        <section className="mt-16 rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8 text-center">
          <h2 className="text-2xl font-bold">{t("cta.title")}</h2>
          <p className="mt-3 text-mute">{t("cta.description")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <Link
              href="/roadmap"
              className="rounded-xl bg-brand px-6 py-3 font-bold text-onb hover:bg-brand/90"
            >
              {t("cta.viewRoadmap")}
            </Link>
            <Link
              href="/contact"
              className="rounded-xl border border-line bg-surface px-6 py-3 font-bold hover:bg-alt"
            >
              {tc("cta")}
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
