"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { Icon } from "@/components/ui/Icon";
import { usePlatformSettings } from "@/lib/usePlatformSettings";

const columns = [
  {
    key: "product",
    links: [
      { key: "features", href: "/#features" },
      { key: "pricing", href: "/price" },
      { key: "whatIs", href: "/what-is-lernia" },
      { key: "whyLernia", href: "/why-lernia" },
      { key: "roadmap", href: "/roadmap" },
    ],
  },
  {
    key: "company",
    links: [
      { key: "about", href: "/about" },
      { key: "contact", href: "/contact" },
      { key: "careers", href: "/careers" },
      { key: "partners", href: "/partners" },
      { key: "press", href: "/press" },
    ],
  },
  {
    key: "resources",
    links: [
      { key: "helpCenter", href: "/help" },
      { key: "documentation", href: "/documentation" },
      { key: "blog", href: "/blog" },
      { key: "community", href: "/community" },
      { key: "status", href: "/status" },
    ],
  },
  {
    key: "legal",
    links: [
      { key: "terms", href: "/terms" },
      { key: "privacy", href: "/privacy" },
      { key: "cookie", href: "/cookie-policy" },
      { key: "security", href: "/security" },
      { key: "gdpr", href: "/gdpr" },
    ],
  },
];

export function Footer() {
  const t = useTranslations("landing.footer");
  const platform = usePlatformSettings();
  const supportEmail = platform.supportEmail || "hello@lernialms.com";
  const supportPhone = platform.supportPhone?.trim();
  const platformName = platform.platformName || "LerniaLMS";
  const socials = [
    { label: "Instagram", href: "https://instagram.com/lernialms", kind: "instagram" },
    { label: "TikTok", href: "https://tiktok.com/@lernialms", kind: "tiktok" },
    { label: "Email", href: `mailto:${supportEmail}`, kind: "email" },
  ];

  return (
    <footer className="relative mt-10 bg-[#0b1020] text-slate-200">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand to-transparent" />

      <div className="mx-auto w-[min(96%,1600px)] px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Link href="/" className="flex shrink-0 items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://cdn.lernialms.com/lernia-logo/2.png"
                alt={platformName}
                className="h-11 w-auto max-w-[220px] object-contain"
              />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              {t("description")}
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  aria-label={s.label}
                  className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-brand/60 hover:bg-brand/20 hover:text-white"
                >
                  {s.kind === "instagram" ? (
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" y1="6.5" x2="17.5" y2="6.5" />
                    </svg>
                  ) : s.kind === "tiktok" ? (
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor">
                      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                    </svg>
                  ) : s.kind === "email" ? (
                    <Icon name="inbox" className="h-[18px] w-[18px]" />
                  ) : (
                    <Icon name="bell" className="h-[18px] w-[18px]" />
                  )}
                </a>
              ))}
            </div>

            <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
              <p className="font-bold text-white">{t("needHelp")}</p>
              <p className="mt-1 text-slate-400">
                {t("emailUs")}{" "}
                <a
                  href={`mailto:${supportEmail}`}
                  className="font-semibold text-brand hover:underline"
                >
                  {supportEmail}
                </a>
                .
                {supportPhone ? (
                  <span className="mt-1 block text-slate-500">{supportPhone}</span>
                ) : null}
              </p>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.key}>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-400">
                {t(`columns.${col.key}`)}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm">
                {col.links.map((link) => {
                  const external = link.href.startsWith("mailto:");
                  return (
                    <li key={link.key}>
                      {external ? (
                        <a
                          href={link.href}
                          className="text-slate-300 transition-colors hover:text-white"
                        >
                          {t(`links.${link.key}`)}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="text-slate-300 transition-colors hover:text-white"
                        >
                          {t(`links.${link.key}`)}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>{t("copyright")}</p>
          <div className="flex flex-wrap gap-4 font-semibold">
            <Link href="/terms" className="hover:text-slate-300">
              {t("terms")}
            </Link>
            <Link href="/privacy" className="hover:text-slate-300">
              {t("privacy")}
            </Link>
            <a href="mailto:hello@lernialms.com" className="hover:text-slate-300">
              {t("support")}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}