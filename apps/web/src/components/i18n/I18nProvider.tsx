"use client";

import {
  NextIntlClientProvider,
  type AbstractIntlMessages,
} from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { localeCookie, type Locale } from "@/i18n/config";

const messageLoaders: Record<
  Locale,
  () => Promise<{ default: AbstractIntlMessages }>
> = {
  id: () => import("../../../messages/id"),
  en: () => import("../../../messages/en"),
};

type LocaleContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => Promise<void>;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function I18nProvider({
  initialLocale,
  initialMessages,
  children,
}: {
  initialLocale: Locale;
  initialMessages: AbstractIntlMessages;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [messages, setMessages] =
    useState<AbstractIntlMessages>(initialMessages);

  const setLocale = useCallback(
    async (next: Locale) => {
      if (next === locale) return;

      const mod = await messageLoaders[next]();
      setMessages(mod.default);
      setLocaleState(next);

      // Mirror for SSR; the account/localStorage remains the source of truth.
      document.cookie = `${localeCookie}=${next}; path=/; max-age=31536000; samesite=lax${
        process.env.NODE_ENV === "production" ? "; secure" : ""
      }`;
      document.documentElement.lang = next;
    },
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  return (
    <LocaleContext.Provider value={value}>
      <NextIntlClientProvider
        locale={locale}
        messages={messages}
        timeZone="Asia/Jakarta"
      >
        {children}
      </NextIntlClientProvider>
    </LocaleContext.Provider>
  );
}

export function useLocalePreference(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error(
      "useLocalePreference must be used inside I18nProvider",
    );
  }
  return ctx;
}
