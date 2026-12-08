"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import {
  guestLocaleStorageKey,
  isLocale,
  resolveLocale,
} from "@/i18n/config";
import { useAuth } from "@/lib/auth";

import { useLocalePreference } from "./I18nProvider";

/**
 * Applies the persisted locale once the session is resolved:
 * - signed-in users always follow their account preference;
 * - guests follow `localStorage`.
 *
 * It intentionally runs only when the signed-in identity changes, so a
 * language switch that fails to save to the account is not reverted on the
 * next render (the new language stays for the current session).
 */
export function LocaleAccountSync() {
  const { user, ready } = useAuth();
  const { locale, setLocale } = useLocalePreference();
  const router = useRouter();
  const syncedUser = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;

    const userId = user?.id ?? null;
    if (syncedUser.current === userId) return;
    syncedUser.current = userId;

    if (user) {
      const accountLocale = resolveLocale(user.preferredLocale);
      if (accountLocale !== locale) {
        void setLocale(accountLocale).then(() => router.refresh());
      }
      return;
    }

    const stored = window.localStorage.getItem(guestLocaleStorageKey);
    if (isLocale(stored)) {
      if (stored !== locale) {
        void setLocale(stored).then(() => router.refresh());
      }
    } else {
      // No guest preference yet (first visit or right after logout): remember
      // the language currently on screen so it survives a reload.
      window.localStorage.setItem(guestLocaleStorageKey, locale);
    }
  }, [ready, user, locale, setLocale, router]);

  // Keep guest tabs in sync when the preference changes in another tab.
  useEffect(() => {
    if (user) return;

    const onStorage = (event: StorageEvent) => {
      if (event.key !== guestLocaleStorageKey) return;
      if (!isLocale(event.newValue) || event.newValue === locale) return;

      void setLocale(event.newValue).then(() => router.refresh());
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [user, locale, setLocale, router]);

  return null;
}
