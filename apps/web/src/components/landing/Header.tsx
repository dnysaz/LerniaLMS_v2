"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { dashboardPathForRole } from "@lernialms/shared";

import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { Icon } from "@/components/ui/Icon";
import { navGroups } from "@/data/landing";
import { useAuth } from "@/lib/auth";

export function Header() {
  const t = useTranslations("landing.header");
  const lnav = useTranslations("landing.nav");
  const nav = useTranslations("nav");
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const { user, ready } = useAuth();
  const initials = user?.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <header
      className="fixed inset-x-0 top-0 z-50 flex flex-col"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <div className="w-full bg-yellow-400 px-4 py-2 text-center text-xs font-semibold text-black shadow-sm sm:text-sm">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
          <span>{t("banner")}</span>
          <Link
            href="/contact"
            className="whitespace-nowrap font-bold underline underline-offset-2 hover:no-underline"
          >
            {t("contact")}
          </Link>
        </div>
      </div>

      <div className="relative mx-auto mt-2 mb-4 flex h-16 w-[min(96%,1600px)] items-stretch justify-between rounded-full border border-line bg-bg pl-6 pr-3 shadow">
        <Link
          href="/"
          className="flex shrink-0 items-center"
          aria-label={t("home")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://cdn.lernialms.com/lernia-logo/1.png"
            alt="LerniaLMS"
            className="h-9 w-auto max-w-[180px] object-contain"
          />
        </Link>

        <nav
          id="nav"
          className="hidden items-stretch md:flex"
          aria-label={t("mainMenu")}
          onMouseLeave={() => setOpenIndex(null)}
        >
          {navGroups.map((group, index) => (
            <div
              key={group.key}
              className="grp flex items-center"
              onMouseEnter={() => setOpenIndex(index)}
            >
              <Link
                href={group.href}
                className="flex items-center gap-1 rounded-full px-4 py-2 text-base font-extrabold text-mute"
                aria-haspopup="true"
                aria-expanded={openIndex === index}
              >
                {lnav(`groups.${group.key}`)}
                <Icon name="chev" className="h-4 w-4" />
              </Link>
              {openIndex === index ? (
                <div className="dd absolute left-0 right-0 top-[calc(100%-24px)] pt-4">
                  <div
                    className="panel grid gap-1 rounded-3xl p-3  shadow"
                    style={{
                      gridTemplateColumns: `repeat(${group.columns}, minmax(0, 1fr))`,
                    }}
                  >
                    {group.items.map((item) => {
                      const isExternal = item.href.startsWith("mailto:");
                      const content = (
                        <>
                          <span className="ico">
                            <Icon name={item.icon} />
                          </span>
                          <span>
                            <b className="block text-sm">
                              {lnav(`items.${item.key}.title`)}
                            </b>
                            <span className="text-xs text-mute">
                              {item.description ??
                                lnav(`items.${item.key}.description`)}
                            </span>
                          </span>
                        </>
                      );

                      return isExternal ? (
                        <a
                          key={`${group.key}-${item.key}`}
                          href={item.href}
                          className="flex gap-3 rounded-2xl p-3 hover:bg-alt"
                        >
                          {content}
                        </a>
                      ) : (
                        <Link
                          key={`${group.key}-${item.key}`}
                          href={item.href}
                          className="flex gap-3 rounded-2xl p-3 hover:bg-alt"
                        >
                          {content}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </nav>

        <div className="flex min-w-0 items-center gap-1">
          <LocaleSwitcher className="mr-1 shrink-0" />
          {!ready ? (
            <span
              aria-hidden="true"
              className="h-10 w-28 animate-pulse rounded-full bg-alt/70"
            />
          ) : user ? (
            <Link
              href={dashboardPathForRole(user.role)}
              title={`${user.name} — ${t("openDashboard")}`}
              className="flex min-w-0 items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 transition-colors hover:border-brand/40"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-brand/10 text-[10px] font-bold text-brand">
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials || <Icon name="user" className="h-4 w-4" />
                )}
              </span>
              <span className="max-w-[110px] truncate text-sm font-bold sm:max-w-[180px]">
                {user.name}
              </span>
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden px-3 text-sm font-bold sm:block"
              >
                {nav("signIn")}
              </Link>
              <Link href="/register" className="btn btn-p px-4 py-2 text-sm">
                {nav("tryFree")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
