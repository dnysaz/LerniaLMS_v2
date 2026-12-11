import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import type { AbstractIntlMessages } from "next-intl";

import enMessages from "../../messages/en";
import idMessages from "../../messages/id";
import { getPublicPlatformSettings } from "../lib/platformSettings";
import { defaultLocale, isLocale, localeCookie } from "./config";

const SUPPORTED_TIME_ZONES = new Set([
  "Asia/Makassar",
  "Asia/Jakarta",
  "Asia/Jayapura",
  "UTC",
]);

const messagesByLocale: Record<string, AbstractIntlMessages> = {
  id: idMessages,
  en: enMessages,
};

export default getRequestConfig(async () => {
  const [cookieStore, platform] = await Promise.all([
    cookies(),
    getPublicPlatformSettings(),
  ]);
  const cookieLocale = cookieStore.get(localeCookie)?.value;
  // The superadmin can pick the fallback language; an explicit cookie still
  // wins because it reflects the visitor's own choice.
  const fallbackLocale = isLocale(platform.defaultLanguage)
    ? platform.defaultLanguage
    : defaultLocale;
  const locale = isLocale(cookieLocale) ? cookieLocale : fallbackLocale;
  const timeZone = SUPPORTED_TIME_ZONES.has(platform.timezone ?? "")
    ? (platform.timezone as string)
    : "Asia/Jakarta";

  return {
    locale,
    messages: messagesByLocale[locale] ?? idMessages,
    timeZone,
  };
});
