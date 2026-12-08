import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import type { AbstractIntlMessages } from "next-intl";

import enMessages from "../../messages/en";
import idMessages from "../../messages/id";
import { defaultLocale, isLocale, localeCookie } from "./config";

const messagesByLocale: Record<string, AbstractIntlMessages> = {
  id: idMessages,
  en: enMessages,
};

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(localeCookie)?.value;
  const locale = isLocale(cookieLocale) ? cookieLocale : defaultLocale;

  return {
    locale,
    messages: messagesByLocale[locale] ?? idMessages,
    timeZone: "Asia/Jakarta",
  };
});
