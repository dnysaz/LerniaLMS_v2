"use client";

import { useEffect, useState } from "react";

import { settingsApi } from "./api";
import {
  normalizePlatformSettings,
  type PublicPlatformSettings,
} from "./platformSettings";

/** Client-side read of the public platform settings (branding, maintenance). */
export function usePlatformSettings(): PublicPlatformSettings {
  const [settings, setSettings] = useState<PublicPlatformSettings>({});

  useEffect(() => {
    let cancelled = false;

    settingsApi
      .publicPlatform()
      .then((res) => {
        if (!cancelled) setSettings(normalizePlatformSettings(res));
      })
      .catch(() => {
        // Fall back to the defaults rendered by each consumer.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return settings;
}
