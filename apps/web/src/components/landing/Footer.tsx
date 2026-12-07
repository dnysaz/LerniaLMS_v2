import Link from "next/link";

import { Icon } from "@/components/ui/Icon";

const socials = [
  { label: "Instagram", href: "https://instagram.com/lernialms", kind: "instagram" },
  { label: "TikTok", href: "https://tiktok.com/@lernialms", kind: "tiktok" },
  { label: "Email", href: "mailto:hello@lernialms.com", kind: "email" },
  { label: "Customer support", href: "mailto:cs@lernialms.com", kind: "support" },
];

const columns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "Pricing", href: "/price" },
      { label: "What is Lernia?", href: "/what-is-lernia" },
      { label: "Why Lernia?", href: "/why-lernia" },
      { label: "Roadmap", href: "/roadmap" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Careers", href: "/careers" },
      { label: "Partners", href: "/partners" },
      { label: "Press", href: "/press" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Help center", href: "/help" },
      { label: "Documentation", href: "/documentation" },
      { label: "Blog", href: "/blog" },
      { label: "Community", href: "/community" },
      { label: "Status", href: "/status" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms and conditions", href: "/terms" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Cookie policy", href: "/cookie-policy" },
      { label: "Security", href: "/security" },
      { label: "GDPR", href: "/gdpr" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative mt-10 bg-[#0b1020] text-slate-200">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand to-transparent" />

      <div className="mx-auto w-[min(96%,1360px)] px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Link href="/" className="f flex items-center gap-2 text-xl font-extrabold text-white">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-onb">
                <Icon name="book" className="h-5 w-5" />
              </span>
              LerniaLMS
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              A general-purpose learning management system for schools,
              universities, training institutes, and course providers. Materials,
              assignments, grades, and attendance in one place.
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
              <p className="font-bold text-white">Need help?</p>
              <p className="mt-1 text-slate-400">
                Email us at{" "}
                <a
                  href="mailto:hello@lernialms.com"
                  className="font-semibold text-brand hover:underline"
                >
                  hello@lernialms.com
                </a>{" "}
                or reach customer support at{" "}
                <a
                  href="mailto:cs@lernialms.com"
                  className="font-semibold text-brand hover:underline"
                >
                  cs@lernialms.com
                </a>
                .
              </p>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-400">
                {col.title}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm">
                {col.links.map((link) => {
                  const external = link.href.startsWith("mailto:");
                  return (
                    <li key={link.label}>
                      {external ? (
                        <a
                          href={link.href}
                          className="text-slate-300 transition-colors hover:text-white"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="text-slate-300 transition-colors hover:text-white"
                        >
                          {link.label}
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
          <p>© 2026 LerniaLMS. All rights reserved.</p>
          <div className="flex flex-wrap gap-4 font-semibold">
            <Link href="/terms" className="hover:text-slate-300">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-slate-300">
              Privacy
            </Link>
            <a href="mailto:cs@lernialms.com" className="hover:text-slate-300">
              Support
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
