"use client";

import { useEffect, useState } from "react";

import { schoolsApi } from "./api";
import { useAuth } from "./auth";

export const SCHOOL_BRANDING_EVENT = "lernia:school-branding";

/** Ask every mounted consumer to re-read the school name and logo. */
export function refreshSchoolBranding() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SCHOOL_BRANDING_EVENT));
  }
}

/**
 * Branding for the signed-in school: the institution name and its uploaded
 * logo. Collectors fall back to LerniaLMS while no school data exists (for
 * example on the platform's own superadmin dashboard).
 */
export function useSchoolBranding() {
  const { user, accessToken } = useAuth();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !user?.schoolName) {
      setLogoUrl(null);
      return;
    }

    let cancelled = false;

    function load() {
      schoolsApi
        .current(accessToken)
        .then((res) => {
          if (!cancelled) setLogoUrl(res?.logoUrl?.trim() || null);
        })
        .catch(() => {
          // Keep the last known logo (or the LerniaLMS default).
        });
    }

    load();
    window.addEventListener(SCHOOL_BRANDING_EVENT, load);

    return () => {
      cancelled = true;
      window.removeEventListener(SCHOOL_BRANDING_EVENT, load);
    };
  }, [accessToken, user?.schoolName]);

  return {
    schoolName: user?.schoolName?.trim() || null,
    logoUrl,
  };
}
