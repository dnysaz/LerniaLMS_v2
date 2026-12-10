import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ContactForm } from "@/components/landing/ContactForm";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/Icon";

export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: "Hubungi Kami",
  description:
    "Hubungi LerniaLMS untuk pertanyaan penjualan, dukungan teknis, kemitraan, atau pertanyaan umum. Kami siap membantu.",
};

const channels: {
  key: string;
  icon: IconName;
  iconClass: string;
  showNote?: boolean;
}[] = [
  {
    key: "general",
    icon: "inbox",
    iconClass: "bg-brand/10 text-brand",
  },
  {
    key: "support",
    icon: "headphones",
    iconClass: "bg-green-500/10 text-green-600",
    showNote: true,
  },
  {
    key: "sales",
    icon: "briefcase",
    iconClass: "bg-purple-500/10 text-purple-600",
  },
  {
    key: "partners",
    icon: "handshake",
    iconClass: "bg-blue-500/10 text-blue-600",
  },
];

export default async function ContactPage() {
  const t = await getTranslations("landing.contactPage");

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">{t("hero.title")}</h1>
          <p className="mt-6 text-lg text-mute">{t("hero.subtitle")}</p>
        </div>

        <div className="mt-16 grid gap-8 lg:grid-cols-2">
          <div className="space-y-8">
            {channels.map((channel) => (
              <section
                key={channel.key}
                className="rounded-2xl border border-line bg-surface p-8"
              >
                <div
                  className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${channel.iconClass}`}
                >
                  <Icon name={channel.icon} className="h-6 w-6" />
                </div>
                <h2 className="text-2xl font-bold">
                  {t(`channels.${channel.key}.title`)}
                </h2>
                <p className="mt-3 text-mute">
                  {t(`channels.${channel.key}.description`)}
                </p>
                <a
                  href="mailto:hello@lernialms.com"
                  className="mt-4 inline-flex items-center gap-2 font-semibold text-brand hover:underline"
                >
                  hello@lernialms.com
                  <Icon name="arrow-right" className="h-4 w-4" />
                </a>
                {channel.showNote ? (
                  <p className="mt-4 text-sm text-mute">
                    {t(`channels.${channel.key}.note`)}
                  </p>
                ) : null}
              </section>
            ))}
          </div>

          <div className="space-y-8">
            <ContactForm />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
