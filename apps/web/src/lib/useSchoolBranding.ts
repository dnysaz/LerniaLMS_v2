"use client";

import { useEffect, useState } from "react";

import { schoolsApi } from "./api";
import { useAuth } from "./auth";
import type { SchoolBrandDisplay } from "./tenantBranding";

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
 *
 * `brandDisplay` is the school admin's choice of what to show in the sidebar:
 * logo + name, logo only, or name only.
 */
export function useSchoolBranding() {
  const { user, accessToken } = useAuth();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [brandDisplay, setBrandDisplay] =
    useState<SchoolBrandDisplay>("logo");

  useEffect(() => {
    if (!accessToken || !user?.schoolName) {
      setLogoUrl(null);
      setBrandDisplay("logo");
      return;
    }

    let cancelled = false;

    function load() {
      schoolsApi
        .current(accessToken)
        .then((res) => {
          if (cancelled) return;
          setLogoUrl(res?.logoUrl?.trim() || null);
          setBrandDisplay(
            res?.brandDisplay === "logo" || res?.brandDisplay === "name"
              ? res.brandDisplay
              : "logo",
          );
        })
        .catch(() => {
          // Keep the last known branding (or the LerniaLMS default).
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
    brandDisplay,
  };
}
