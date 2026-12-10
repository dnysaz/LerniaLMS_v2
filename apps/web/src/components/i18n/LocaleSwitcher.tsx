"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { applyLocale } from "@/app/actions/locale";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import {
  guestLocaleStorageKey,
  localeLabels,
  locales,
  type Locale,
} from "@/i18n/config";
import { authApi, ensureCsrfToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";

import { useLocalePreference } from "./I18nProvider";

/**
 * Internal query marker. Next caches the RSC payload per URL, so a plain
 * `router.refresh()` can replay the previous locale; a unique URL guarantees
 * a fresh server render. The marker is removed from the address bar right
 * after the new tree is rendered.
 */
const LOCALE_PARAM = "_lang";

/** Switches the UI language and persists it to the account or to the guest store. */
export function useChangeLocale() {
  const { user, accessToken, updateUser } = useAuth();
  const { locale, setLocale } = useLocalePreference();
  const router = useRouter();
  const toast = useToast();
  const t = useTranslations("language");
  const [, startTransition] = useTransition();

  return useCallback(
    async (next: Locale) => {
      if (next === locale) return;

      await setLocale(next);

      try {
        await applyLocale(next);
      } catch {
        // The browser cookie written by `setLocale` still applies.
      }

      if (user) {
        try {
          const csrf = await ensureCsrfToken();
          const updated = await authApi.updateMe(
            accessToken,
            { preferredLocale: next },
            csrf ?? undefined,
          );
          updateUser(updated);
        } catch {
          // Keep the new language for this session; the account preference
          // will win again on the next login.
          toast.error(t("saveError"));
        }
      } else {
        window.localStorage.setItem(guestLocaleStorageKey, next);
      }

      // Server Components still hold the previous locale. A plain refresh
      // reuses the cached RSC payload for the same URL, so give the switch a
      // unique URL; an effect below removes the marker from the address bar.
      const url = new URL(window.location.href);
      url.searchParams.set(LOCALE_PARAM, next);
      startTransition(() => {
        router.replace(`${url.pathname}${url.search}${url.hash}`);
      });
    },
    [accessToken, locale, router, setLocale, t, toast, updateUser, user],
  );
}

export function LocaleSwitcher({ className = "" }: { className?: string }) {
  const { locale } = useLocalePreference();
  const changeLocale = useChangeLocale();
  const t = useTranslations("language");
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Drop the internal marker once the server-rendered tree is on screen.
  useEffect(() => {
    if (!searchParams?.has(LOCALE_PARAM)) return;

    const url = new URL(window.location.href);
    url.searchParams.delete(LOCALE_PARAM);
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [searchParams]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={t("label")}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-sm font-bold transition-colors hover:border-brand/40 sm:px-3"
      >
        <Icon name="globe" className="h-4 w-4 text-mute" />
        <span>{localeLabels[locale].short}</span>
        <Icon name="chev" className="hidden h-3.5 w-3.5 text-mute sm:block" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={t("label")}
          className="panel absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-2xl p-1 shadow-lg"
        >
          {locales.map((option) => {
            const active = option === locale;
            return (
              <button
                key={option}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setOpen(false);
                  void changeLocale(option);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors hover:bg-alt ${
                  active ? "text-brand" : ""
                }`}
                title={t("switchTo", { language: localeLabels[option].label })}
              >
                <span>{t(option)}</span>
                <span className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-mute">
                    {localeLabels[option].short}
                  </span>
                  {active ? (
                    <Icon name="check" className="h-4 w-4" />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
