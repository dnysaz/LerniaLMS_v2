import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/cookie-policy" },
  title: "Kebijakan Cookie",
  description:
    "Pelajari bagaimana LerniaLMS menggunakan cookie dan teknologi serupa untuk menyediakan, mengamankan, dan meningkatkan layanan.",
};

const cookieTypes = ["essential", "preference", "analytics"] as const;

export default async function CookiePolicyPage() {
  const t = await getTranslations("landing.cookie");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-4xl font-bold">{t("title")}</h1>
        <p className="mt-4 text-mute">{t("updated")}</p>

        <div className="mt-10 space-y-8 leading-relaxed text-mute">
          <section>
            <h2 className="text-xl font-bold text-ink">{t("what.title")}</h2>
            <p className="mt-3">{t("what.body")}</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t("how.title")}</h2>
            <p className="mt-3">{t("how.intro")}</p>
            <ul className="mt-3 list-disc space-y-2 pl-6">
              {cookieTypes.map((type) => (
                <li key={type}>
                  <strong className="text-ink">{t(`how.${type}.title`)}</strong>{" "}
                  {t(`how.${type}.body`)}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t("third.title")}</h2>
            <p className="mt-3">{t("third.body")}</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t("managing.title")}</h2>
            <p className="mt-3">{t("managing.body")}</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t("contact.title")}</h2>
            <p className="mt-3">
              {t("contact.prefix")}{" "}
              <a
                href="mailto:hello@lernialms.com"
                className="font-semibold text-brand hover:underline"
              >
                hello@lernialms.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
