import Link from "next/link";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { getTenantBranding } from "@/lib/tenantBranding";

const DEFAULT_LOGO = "https://cdn.lernialms.com/lernia-logo/2.png";

type AuthLayoutProps = {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
};

export async function AuthLayout({
  title,
  description,
  children,
  footer,
}: AuthLayoutProps) {
  const t = await getTranslations("auth.layout");
  const highlights = [t("highlight1"), t("highlight2"), t("highlight3")];

  // On a school subdomain the sign-in pages carry that school's identity;
  // the main domain keeps the LerniaLMS branding.
  const branding = await getTenantBranding();
  const brandName = branding?.name ?? "LerniaLMS";
  const brandLogo = branding?.logoUrl ?? DEFAULT_LOGO;
  const showBrandLogo = (branding?.brandDisplay ?? "both") !== "name";
  const showBrandName = (branding?.brandDisplay ?? "both") !== "logo";

  return (
    <div className="band b-hero flex min-h-dvh items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
      <div className="w-full max-w-5xl">
        <div className="panel grid w-full overflow-hidden rounded-[32px] shadow-[0_40px_80px_-48px_rgba(13,18,32,.45)] lg:grid-cols-[1.05fr_1fr]">
          <aside
            className="relative hidden flex-col justify-between gap-12 p-10 lg:flex"
            style={{ background: "var(--brand)", color: "var(--onb)" }}
          >
            <span
              aria-hidden="true"
              className="absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-20"
              style={{ background: "currentColor" }}
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full opacity-10"
              style={{ background: "currentColor" }}
            />

            <div className="relative">
              <Link href="/" className="flex shrink-0 items-center gap-3">
                {showBrandLogo ? (
                  <span
                    className={
                      branding?.logoUrl
                        ? "inline-flex items-center rounded-xl bg-white/95 px-2.5 py-1.5"
                        : "inline-flex items-center"
                    }
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={brandLogo}
                      alt={brandName}
                      className="h-10 w-auto max-w-[200px] object-contain"
                    />
                  </span>
                ) : null}
                {branding && showBrandName ? (
                  <span className="text-sm font-bold leading-tight">
                    {branding.name}
                  </span>
                ) : null}
              </Link>

              <h2 className="f mt-14 max-w-sm text-4xl font-bold leading-[1.1]">
                {t("headline")}
              </h2>
              <p className="mt-4 max-w-sm text-[15px] opacity-85">
                {t("description")}
              </p>

              <ul className="mt-8 space-y-3 text-sm font-medium">
                {highlights.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="mt-0.5 h-4 w-4 shrink-0">
                      <Icon name="check" className="h-4 w-4" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <p className="relative text-xs opacity-70">
              © {new Date().getFullYear()} {brandName}
            </p>
          </aside>

          <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
            <div className="mb-8 flex items-center justify-between gap-3">
              <Link
                href="/"
                aria-label={brandName}
                className={
                  branding?.logoUrl
                    ? "inline-flex shrink-0 items-center gap-2 lg:hidden"
                    : "inline-flex shrink-0 items-center rounded-xl bg-brand px-3 py-2 lg:hidden"
                }
              >
                {showBrandLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={brandLogo}
                    alt={brandName}
                    className="h-7 w-auto max-w-[150px] object-contain"
                  />
                ) : null}
                {branding && showBrandName ? (
                  <span className="max-w-[140px] truncate text-sm font-bold text-ink">
                    {branding.name}
                  </span>
                ) : null}
              </Link>
              <LocaleSwitcher className="ml-auto" />
            </div>

            <div>
              <h1 className="f text-2xl font-bold sm:text-3xl">{title}</h1>
              <p className="mt-2 text-sm text-mute">{description}</p>
            </div>

            <div className="mt-7">{children}</div>

            {footer ? (
              <div className="mt-7 border-t border-line pt-5 text-sm text-mute">
                {footer}
              </div>
            ) : null}
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-mute">
          <Link href="/" className="hover:text-ink">
            {t("backHome")}
          </Link>
        </p>
      </div>
    </div>
  );
}
