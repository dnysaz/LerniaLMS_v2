"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { isLocale, localeCookie } from "@/i18n/config";

/**
 * Persists the UI language for the next request and re-renders the current
 * route so Server Components switch language too.
 *
 * Writing the cookie here (instead of from the browser) makes the change part
 * of the action response, so it is guaranteed to be sent on the render that
 * follows; a client-side `document.cookie` write can race with the fetch and
 * leave the page one language behind.
 */
export async function applyLocale(next: string): Promise<void> {
  if (!isLocale(next)) {
    throw new Error("Unsupported locale");
  }

  const store = await cookies();
  store.set(localeCookie, next, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  revalidatePath("/", "layout");
}
