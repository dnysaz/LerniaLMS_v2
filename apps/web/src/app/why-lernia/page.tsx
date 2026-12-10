import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/why-lernia" },
  title: { absolute: "Mengapa Memilih LerniaLMS? | Manfaat & Keunggulan" },
  description:
    "Temukan alasan sekolah, universitas, dan pusat pelatihan memilih LerniaLMS untuk kebutuhan manajemen pembelajaran mereka. Sederhana, bertenaga, dan terjangkau.",
};

const benefits: { key: string; icon: IconName; iconClass: string }[] = [
  { key: "easy", icon: "zap", iconClass: "bg-brand/10 text-brand" },
  {
    key: "complete",
    icon: "check-circle",
    iconClass: "bg-green-500/10 text-green-600",
  },
  {
    key: "affordable",
    icon: "dollar-sign",
    iconClass: "bg-purple-500/10 text-purple-600",
  },
  { key: "secure", icon: "shield", iconClass: "bg-blue-500/10 text-blue-600" },
  {
    key: "mobile",
    icon: "smartphone",
    iconClass: "bg-orange-500/10 text-orange-600",
  },
  { key: "support", icon: "users", iconClass: "bg-pink-500/10 text-pink-600" },
];

const outcomes = ["admin", "communication", "costs"] as const;
const comparisonRows = ["setup", "mobile", "pricing", "support", "updates"] as const;

export default async function WhyLerniaPage() {
  const t = await getTranslations("landing.whyLernia");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mt-6 text-lg text-mute">{t("hero.subtitle")}</p>
        </div>

        <div className="mt-16 space-y-16">
          <section>
            <h2 className="text-center text-3xl font-bold">{t("built.title")}</h2>
            <div className="mt-10 grid gap-8 md:grid-cols-2">
              {benefits.map((benefit) => (
                <div
                  key={benefit.key}
                  className="rounded-2xl border border-line bg-surface p-8"
                >
                  <div
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${benefit.iconClass}`}
                  >
                    <Icon name={benefit.icon} className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-xl font-bold">
                    {t(`built.items.${benefit.key}.title`)}
                  </h3>
                  <p className="mt-2 leading-relaxed text-mute">
                    {t(`built.items.${benefit.key}.description`)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-gradient-to-br from-brand/5 to-purple-500/5 p-10">
            <h2 className="text-2xl font-bold">{t("outcomes.title")}</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {outcomes.map((outcome) => (
                <div
                  key={outcome}
                  className="rounded-2xl border border-line bg-surface p-6"
                >
                  <h3 className="font-bold">
                    {t(`outcomes.items.${outcome}.title`)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-mute">
                    {t(`outcomes.items.${outcome}.description`)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold">{t("compare.title")}</h2>
            <div className="mt-8 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className="pb-4">{t("compare.columns.feature")}</th>
                    <th className="pb-4 text-center">
                      {t("compare.columns.lernia")}
                    </th>
                    <th className="pb-4 text-center text-mute">
                      {t("compare.columns.traditional")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {comparisonRows.map((row) => (
                    <tr key={row}>
                      <td className="py-4">{t(`compare.rows.${row}.feature`)}</td>
                      <td className="py-4 text-center">
                        {t(`compare.rows.${row}.lernia`)}
                      </td>
                      <td className="py-4 text-center text-mute">
                        {t(`compare.rows.${row}.traditional`)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10 text-center">
            <h2 className="text-3xl font-bold">{t("cta.title")}</h2>
            <p className="mt-4 text-lg text-mute">{t("cta.subtitle")}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="rounded-xl bg-brand px-8 py-4 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                {t("cta.start")}
              </Link>
              <Link
                href="/contact"
                className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt"
              >
                {t("cta.demo")}
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
