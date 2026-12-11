"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { settingsApi } from "./api";
import {
  normalizePlatformSettings,
  type PublicPlatformSettings,
} from "./platformSettings";

// One shared copy for every consumer (notice bar, footer, ...) plus a set of
// subscribers so a saved change can update all of them without a reload.
let cache: PublicPlatformSettings | null = null;
let pending: Promise<PublicPlatformSettings> | null = null;
const listeners = new Set<(settings: PublicPlatformSettings) => void>();

/**
 * Fetch the public platform settings and push the result to every mounted
 * consumer. Call this after a superadmin saves, so the new notice/branding
 * shows up right away.
 */
export function refreshPlatformSettings(): Promise<PublicPlatformSettings> {
  if (!pending) {
    pending = settingsApi
      .publicPlatform()
      .then((res) => {
        const next = normalizePlatformSettings(res);
        cache = next;
        listeners.forEach((listener) => listener(next));
        return next;
      })
      .catch(() => cache ?? {})
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

/** Client-side read of the public platform settings (branding, maintenance). */
export function usePlatformSettings(): PublicPlatformSettings {
  const pathname = usePathname();
  const [settings, setSettings] = useState<PublicPlatformSettings>(
    () => cache ?? {},
  );

  useEffect(() => {
    const listener = (next: PublicPlatformSettings) => setSettings(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  // Re-read whenever the visitor moves to another page, so settings changed
  // by someone else in the meantime are picked up without a hard reload.
  useEffect(() => {
    void refreshPlatformSettings();
  }, [pathname]);

  return settings;
}
