"use client";

import type { Role } from "@lernialms/shared";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { EmailVerificationGate } from "@/components/auth/EmailVerificationGate";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { DashboardNavSection } from "@/data/dashboard";
import { useAuth } from "@/lib/auth";
import { useSchoolBranding } from "@/lib/useSchoolBranding";

import { cx } from "./Primitives";
import { NotificationsBell } from "./NotificationsBell";
import { PageHelpButton } from "./PageHelpButton";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { PlatformNoticeBar } from "@/components/PlatformNoticeBar";
import { SearchModal } from "./SearchModal";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";

function readCollapsedPreference(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem("lernia:sidebar-collapsed") === "1";
}

type DashboardShellProps = {
  role: Role;
  roleLabel: string;
  nav: DashboardNavSection[];
  title: string;
  subtitle: string;
  eyebrow?: string;
  actions?: ReactNode;
  headerless?: boolean;
  sidebarCard?: ReactNode;
  children: ReactNode;
};

export function DashboardShell(props: DashboardShellProps) {
  return (
    <RequireAuth role={props.role}>
      <ShellContent {...props} />
    </RequireAuth>
  );
}

function ShellContent({
  role,
  roleLabel,
  nav,
  title,
  subtitle,
  eyebrow,
  actions,
  headerless,
  sidebarCard,
  children,
}: DashboardShellProps) {
  const t = useTranslations("shell");
  const { user, logout } = useAuth();
  const branding = useSchoolBranding();
  const brandName = branding.schoolName || "LerniaLMS";
  const brandLogo =
    branding.logoUrl || "https://cdn.lernialms.com/lernia-logo/1.png";
  // The school admin chooses what the sidebar shows as its brand. The
  // platform (sys admin) sidebar has no school, so it stays logo only.
  const showBrandLogo = branding.brandDisplay !== "name";
  const showBrandName =
    role !== "SUPERADMIN" && branding.brandDisplay !== "logo";
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsedPreference);
  const [collapsedReady, setCollapsedReady] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  const navScrollKey = `lernia:sidebar-scroll:${role}`;

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const saved = window.sessionStorage.getItem(navScrollKey);
    if (saved) {
      const top = Number(saved);
      if (Number.isFinite(top)) navEl.scrollTop = top;
    }
  }, [navScrollKey, pathname]);

  function handleNavScroll() {
    const navEl = navRef.current;
    if (!navEl) return;
    window.sessionStorage.setItem(navScrollKey, String(navEl.scrollTop));
  }

  useEffect(() => {
    setCollapsedReady(true);
  }, []);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(
        "lernia:sidebar-collapsed",
        next ? "1" : "0",
      );
      return next;
    });
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await logout();
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  // Signed-in but email not confirmed yet (e.g. straight after registering):
  // block the whole dashboard behind the blank confirmation page.
  if (user?.emailVerifiedAt === null) {
    return <EmailVerificationGate />;
  }

  return (
    <>
      <div className="min-h-dvh bg-alt">
      <button
        type="button"
        aria-label={t("ui.closeMenu")}
        tabIndex={open ? 0 : -1}
        onClick={() => setOpen(false)}
        className={cx(
          "fixed inset-0 z-40 bg-[#0d1220]/50 backdrop-blur-sm transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        suppressHydrationWarning
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col flex-shrink-0 border-r border-line bg-surface lg:translate-x-0",
          collapsedReady && "transition-[width,transform] duration-300",
          open ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-[84px]" : "lg:w-[280px]",
        )}
        aria-label={t("ui.navLabel")}
      >
        <div
          className={cx(
            "flex h-16 shrink-0 items-center border-b border-line",
            collapsed
              ? "justify-between gap-1 px-4 lg:justify-center lg:px-2"
              : "justify-between gap-2 px-5",
          )}
        >
          <Link
            href="/"
            className={cx(
              "flex min-w-0 items-center gap-2.5",
              collapsed && "lg:hidden",
            )}
            title={brandName}
            aria-label={brandName}
          >
            {showBrandLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brandLogo}
                alt={brandName}
                className={cx(
                  "h-8 w-auto shrink-0 object-contain",
                  showBrandName ? "max-w-[96px]" : "max-w-[160px]",
                )}
              />
            ) : null}
            {showBrandName ? (
              <span className="f line-clamp-2 min-w-0 text-[15px] font-extrabold leading-[1.2] tracking-[-0.015em] text-ink">
                {brandName}
              </span>
            ) : null}
          </Link>
          {collapsed && !showBrandLogo ? (
            <span
              className="hidden h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand text-xs font-extrabold text-onb lg:grid"
              aria-hidden="true"
            >
              {brandName.slice(0, 1).toUpperCase()}
            </span>
          ) : null}
          <button
            type="button"
            onClick={toggleCollapsed}
            className="hidden h-8 w-8 place-items-center rounded-lg text-mute hover:bg-alt hover:text-ink lg:grid"
            aria-label={collapsed ? t("ui.expandSidebar") : t("ui.collapseSidebar")}
            title={collapsed ? t("ui.expandSidebar") : t("ui.collapseSidebar")}
          >
            <Icon
              name="chev"
              className={cx("h-4 w-4", collapsed ? "-rotate-90" : "rotate-90")}
            />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-9 w-9 place-items-center rounded-lg text-mute hover:bg-alt hover:text-ink lg:hidden"
            aria-label={t("ui.closeMenu")}
          >
            <Icon name="plus" className="h-5 w-5 rotate-45" />
          </button>
        </div>

        <div className={cx("shrink-0 py-4", collapsed ? "lg:px-2" : "px-4")}>
          <div className="flex items-center gap-3 rounded-xl border border-line bg-alt/60 p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-onb">
              <Icon
                name={
                  role === "SUPERADMIN"
                    ? "shield"
                    : role === "ADMIN"
                      ? "school"
                      : role === "TEACHER"
                        ? "cap"
                        : "user"
                }
                className="h-5 w-5"
              />
            </span>
            <div className={cx("min-w-0", collapsed && "lg:hidden")}>
              <p className="truncate text-sm font-bold">{roleLabel}</p>
              {showBrandName ? (
                <p className="truncate text-xs text-mute">{brandName}</p>
              ) : null}
            </div>
          </div>
        </div>

        <nav ref={navRef} onScroll={handleNavScroll} className={cx("flex-1 overflow-y-auto pb-5", collapsed ? "lg:px-2" : "px-3")}>
          {nav.map((section) => (
            <div key={section.label} className="mb-5 last:mb-0">
              <p
                className={cx(
                  "mb-1.5 px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-mute/80",
                  collapsed && "lg:hidden",
                )}
              >
                {t(`nav.sections.${section.label}`)}
              </p>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const isOverview =
                    item.href.split("/").filter(Boolean).length === 1;
                  const active = isOverview
                    ? pathname === item.href
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);

                  return (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? t(`nav.items.${item.label}`) : undefined}
                        className={cx(
                          "flex items-center rounded-xl py-2.5 text-sm font-semibold transition-colors",
                          collapsed
                            ? "gap-3 px-3 lg:justify-center lg:px-0"
                            : "gap-3 px-3",
                          active
                            ? "bg-brand text-onb  shadow"
                            : "text-mute hover:bg-alt hover:text-ink",
                        )}
                      >
                        <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                        <span
                          className={cx(
                            "flex-1 truncate",
                            collapsed && "lg:hidden",
                          )}
                        >
                          {t(`nav.items.${item.label}`)}
                        </span>
                        {item.badge ? (
                          <span
                            className={cx(
                              "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                              collapsed && "lg:hidden",
                              active
                                ? "bg-white/20 text-onb"
                                : "bg-alt text-mute",
                            )}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {sidebarCard ? (
          <div
            className={cx(
              "shrink-0 border-t border-line p-4",
              collapsed && "lg:hidden",
            )}
          >
            {sidebarCard}
          </div>
        ) : null}

        <div className="shrink-0 border-t border-line px-5 py-3 text-[11px] text-mute">
          
        </div>
      </aside>

      <div
        suppressHydrationWarning
        className={cx(
          collapsedReady && "transition-[padding] duration-300",
          collapsed ? "lg:pl-[84px]" : "lg:pl-[280px]",
        )}
      >
        <PlatformNoticeBar />
        <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
          <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-mute hover:text-ink lg:hidden"
              aria-label={t("ui.openMenu")}
            >
              <Icon name="menu" className="h-5 w-5" />
            </button>

            <div className="hidden min-w-0 md:block">
              {showBrandName ? (
                <p className="max-w-[220px] truncate text-[11px] font-bold uppercase tracking-[0.14em] text-mute">
                  {brandName}
                </p>
              ) : null}
              <p className="truncate text-sm font-bold">{roleLabel}</p>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex h-10 w-64 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-left text-mute transition-colors hover:bg-alt hover:text-ink max-xl:hidden"
                aria-label={t("ui.search")}
              >
                <Icon name="search" className="h-4 w-4 shrink-0" />
                <span className="w-full truncate text-sm placeholder:text-mute/70">
                  {t("ui.searchPlaceholder")}
                </span>
                <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] font-bold">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-mute hover:text-ink xl:hidden"
                aria-label={t("ui.search")}
              >
                <Icon name="search" className="h-[18px] w-[18px]" />
              </button>

              <LocaleSwitcher />

              <NotificationsBell />

              <div className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface pl-1 pr-1 sm:pr-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand/10 text-xs font-extrabold text-brand">
                  {(user?.name ?? "?")
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase())
                    .join("")}
                </span>
                <div className="hidden max-w-[140px] sm:block">
                  <p className="truncate text-xs font-bold leading-tight">
                    {user?.name}
                  </p>
                  <p className="truncate text-[10px] text-mute">{roleLabel}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-mute transition-colors hover:border-red-500/40 hover:text-red-600 disabled:opacity-60"
                aria-label={t("ui.signOut")}
                title={t("ui.signOut")}
              >
                <Icon name="logout" className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {user?.mustChangePassword &&
          (role === "TEACHER" || role === "STUDENT") ? (
            <div
              role="status"
              className="mb-5 flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="font-semibold">{t("defaultPassword.message")}</p>
              <Link
                href={role === "TEACHER" ? "/teacher/profile" : "/student/profile"}
                className="btn btn-p shrink-0 px-3 py-2 text-xs"
              >
                {t("defaultPassword.action")}
              </Link>
            </div>
          ) : null}
          {headerless ? null : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
                    {eyebrow ?? t("ui.dashboard")}
                  </p>
                </div>
                <h1 className="f mt-1 text-2xl font-bold sm:text-3xl">{title}</h1>
                <p className="mt-1 max-w-none text-sm text-mute">{subtitle}</p>
              </div>
              {actions ? (
                <div className="flex flex-wrap gap-2">{actions}</div>
              ) : null}
            </div>
          )}

          <div id="ringkasan" className={headerless ? "space-y-6" : "mt-6 space-y-5"}>
            <Suspense fallback={<PageLoadingSkeleton />}>
              <div key={pathname} className="space-y-6">{children}</div>
            </Suspense>
          </div>
        </main>
      </div>
      </div>
    <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    <PageHelpButton key={pathname} title={title} />
    </>
  );
}

export function PrimaryAction({
  icon,
  children,
  onClick,
}: {
  icon: IconName;
  children: ReactNode;
  onClick?: () => void | Promise<void>;
}) {
  return (
    <button type="button" className="btn btn-p px-4 py-2.5 text-sm" onClick={onClick}>
      <Icon name={icon} className="h-4 w-4" />
      {children}
    </button>
  );
}

export function OutlineAction({
  icon,
  children,
  onClick,
}: {
  icon: IconName;
  children: ReactNode;
  onClick?: () => void | Promise<void>;
}) {
  return (
    <button type="button" className="btn btn-o px-4 py-2.5 text-sm" onClick={onClick}>
      <Icon name={icon} className="h-4 w-4" />
      {children}
    </button>
  );
}
