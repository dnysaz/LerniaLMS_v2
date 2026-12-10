import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  alternates: { canonical: "/roadmap" },
  title: "Peta Jalan Produk",
  description:
    "Lihat apa yang akan hadir berikutnya di LerniaLMS. Peta jalan produk kami menampilkan fitur dan peningkatan yang direncanakan berdasarkan masukan pengguna.",
};

type Group = {
  key: "launched" | "developing" | "planned" | "considering";
  items: string[];
  icon: IconName;
  iconClass: string;
  boxClass: string;
  badgeClass?: string;
  showTimeline?: boolean;
};

const groups: Group[] = [
  {
    key: "launched",
    items: ["pwa", "security", "certificates"],
    icon: "check-circle",
    iconClass: "bg-green-500/10 text-green-600",
    boxClass: "border-green-500/20 bg-green-500/5",
    badgeClass:
      "bg-green-500/10 text-xs font-bold text-green-600",
  },
  {
    key: "developing",
    items: ["grading", "video", "analytics"],
    icon: "zap",
    iconClass: "bg-brand/10 text-brand",
    boxClass: "border-line bg-surface",
    badgeClass: "bg-brand/10 text-xs font-bold text-brand",
    showTimeline: true,
  },
  {
    key: "planned",
    items: ["mobile", "parent", "gamification", "api", "languages"],
    icon: "calendar",
    iconClass: "bg-purple-500/10 text-purple-600",
    boxClass: "border-line bg-surface",
    badgeClass: "bg-purple-500/10 text-xs font-bold text-purple-600",
    showTimeline: true,
  },
  {
    key: "considering",
    items: ["pathways", "forums", "marketplace", "blockchain"],
    icon: "lightbulb",
    iconClass: "bg-slate-500/10 text-slate-600",
    boxClass: "border-line bg-surface",
  },
];

export default async function RoadmapPage() {
  const t = await getTranslations("landing.roadmap");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mt-6 text-lg text-mute">{t("hero.subtitle")}</p>
        </div>

        <div className="mt-16 space-y-12">
          {groups.map((group) => (
            <section key={group.key}>
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full ${group.iconClass}`}
                >
                  <Icon name={group.icon} className="h-5 w-5" />
                </div>
                <h2 className="text-2xl font-bold">{t(`${group.key}.title`)}</h2>
              </div>
              <div className="mt-6 space-y-4">
                {group.items.map((item) => (
                  <div
                    key={item}
                    className={`rounded-2xl border p-6 ${group.boxClass}`}
                  >
                    {group.showTimeline ? (
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="font-bold">
                            {t(`${group.key}.items.${item}.title`)}
                          </h3>
                          <p className="mt-2 text-sm text-mute">
                            {t(`${group.key}.items.${item}.description`)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1 ${group.badgeClass}`}
                        >
                          {t(`${group.key}.items.${item}.when`)}
                        </span>
                      </div>
                    ) : (
                      <>
                        <h3 className="font-bold">
                          {t(`${group.key}.items.${item}.title`)}
                        </h3>
                        <p className="mt-2 text-sm text-mute">
                          {t(`${group.key}.items.${item}.description`)}
                        </p>
                        {group.badgeClass ? (
                          <span
                            className={`mt-3 inline-block rounded-full px-3 py-1 ${group.badgeClass}`}
                          >
                            {t("launched.badge")}
                          </span>
                        ) : null}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}

          <section className="rounded-2xl border border-brand/20 bg-brand/5 p-8">
            <h2 className="text-2xl font-bold">{t("cta.title")}</h2>
            <p className="mt-4 text-mute">{t("cta.body")}</p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link
                href="/contact"
                className="rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                {t("cta.feedback")}
              </Link>
              <Link
                href="/community"
                className="rounded-xl border border-line bg-surface px-6 py-3 font-bold transition-colors hover:bg-alt"
              >
                {t("cta.community")}
              </Link>
            </div>
          </section>

          <section className="text-center text-sm text-mute">
            <p>{t("note.body")}</p>
            <p className="mt-2">{t("note.updated")}</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
