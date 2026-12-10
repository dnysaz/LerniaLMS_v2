import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/gdpr" },
  title: "GDPR",
  description:
    "Komitmen LerniaLMS terhadap kepatuhan GDPR, hak subjek data, dan bagaimana kami menangani data pribadi pengguna UE.",
};

const rights = [
  "access",
  "rectification",
  "erasure",
  "restriction",
  "portability",
  "objection",
] as const;

export default async function GdprPage() {
  const t = await getTranslations("landing.gdpr");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-4xl font-bold">{t("title")}</h1>
        <p className="mt-4 text-mute">{t("updated")}</p>

        <div className="mt-10 space-y-8 leading-relaxed text-mute">
          <section>
            <h2 className="text-xl font-bold text-ink">
              {t("commitment.title")}
            </h2>
            <p className="mt-3">{t("commitment.body")}</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t("rights.title")}</h2>
            <p className="mt-3">{t("rights.intro")}</p>
            <ul className="mt-3 list-disc space-y-2 pl-6">
              {rights.map((right) => (
                <li key={right}>
                  <strong className="text-ink">
                    {t(`rights.${right}.title`)}
                  </strong>{" "}
                  {t(`rights.${right}.body`)}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">
              {t("processing.title")}
            </h2>
            <p className="mt-3">{t("processing.body")}</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t("retention.title")}</h2>
            <p className="mt-3">{t("retention.body")}</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t("dpo.title")}</h2>
            <p className="mt-3">
              {t("dpo.before")}{" "}
              <a
                href="mailto:hello@lernialms.com"
                className="font-semibold text-brand hover:underline"
              >
                hello@lernialms.com
              </a>
              {t("dpo.after")}
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
